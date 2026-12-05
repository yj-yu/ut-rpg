#!/usr/bin/env python3
"""Playwright SwiftShader E2E visual & performance verification harness.

Reusable across ``univ-rpg-template`` and all synced national university campus
repos (e.g. ``pnu-rpg``, ``cbnu-rpg``, ``kyungpook-rpg``). Zero third-party
dependencies beyond Python stdlib and pre-installed ``playwright``.

Example usage:
    python3 tests/verify_gfx_e2e.py \\
        --root /home/antigravity/yj-yu/cbnu-rpg \\
        --tiers low,mid,high \\
        --times 14:00,18:00,21:30 \\
        --out /home/antigravity/.gemini/jetski/scratch/teamwork_tmp/e2e_cbnu \\
        --max-calls 200
"""

from __future__ import annotations

import argparse
import base64
import datetime
import functools
import http.server
import json
import math
import os
import re
import struct
import sys
import threading
import zlib
from pathlib import Path
from typing import Any

from playwright.sync_api import sync_playwright

DEFAULT_ROOT = "/home/antigravity/yj-yu/univ-rpg-template"
DEFAULT_OUT = "/home/antigravity/.gemini/jetski/scratch/teamwork_tmp/verify_gfx_e2e"
VALID_TIERS = ("low", "mid", "high")

# Per-campus data/config files that must never be replaced by --engine-override.
CAMPUS_PROTECTED_FILES = frozenset({
    "school.js",
    "campus-traffic.js",
    "campus.json",
    "index.html",
    "config.js",
})

SWIFTSHADER_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--no-sandbox",
    "--disable-dev-shm-usage",
]

# Pause continuous WebGL rAF loops briefly while taking screenshots so
# software SwiftShader does not starve Chromium's compositor Readback.
_RAF_PAUSE_INIT_SCRIPT = """
(() => {
  const origRAF = window.requestAnimationFrame.bind(window);
  const queued = [];
  window.__e2ePauseRAF = false;
  window.requestAnimationFrame = (cb) => {
    if (window.__e2ePauseRAF) {
      queued.push(cb);
      return 0;
    }
    return origRAF(cb);
  };
  window.__e2eResumeRAF = () => {
    window.__e2ePauseRAF = false;
    while (queued.length) origRAF(queued.shift());
  };
})();
"""


class _QuietHTTPHandler(http.server.SimpleHTTPRequestHandler):
    """Static file handler that suppresses per-request access logs."""

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class _QuietThreadingHTTPServer(http.server.ThreadingHTTPServer):
    """ThreadingHTTPServer that silences benign client disconnect errors."""

    request_queue_size = 128
    daemon_threads = True

    def handle_error(self, request: Any, client_address: Any) -> None:
        exc_type = sys.exc_info()[0]
        if exc_type in (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            return
        super().handle_error(request, client_address)


def _parse_tiers(raw: str) -> list[str]:
    tiers = [t.strip().lower() for t in raw.split(",") if t.strip()]
    if not tiers:
        raise argparse.ArgumentTypeError("At least one tier is required.")
    invalid = [t for t in tiers if t not in VALID_TIERS]
    if invalid:
        raise argparse.ArgumentTypeError(
            f"Invalid tier(s): {', '.join(invalid)}. Expected subset of {VALID_TIERS}."
        )
    return tiers


def _parse_times(raw: str) -> list[tuple[int, int, str]]:
    items = [t.strip() for t in raw.split(",") if t.strip()]
    if not items:
        raise argparse.ArgumentTypeError("At least one time-of-day value is required.")
    parsed: list[tuple[int, int, str]] = []
    for item in items:
        parts = item.split(":")
        if len(parts) == 1:
            h_str, m_str = parts[0], "0"
        elif len(parts) == 2:
            h_str, m_str = parts
        else:
            raise argparse.ArgumentTypeError(f"Invalid time '{item}'. Use HH:MM.")
        try:
            hour = int(h_str)
            minute = int(m_str)
        except ValueError as exc:
            raise argparse.ArgumentTypeError(f"Invalid time '{item}'. Use HH:MM.") from exc
        if not (0 <= hour <= 23 and 0 <= minute <= 59):
            raise argparse.ArgumentTypeError(
                f"Time '{item}' out of range (00:00-23:59)."
            )
        parsed.append((hour, minute, f"{hour:02d}:{minute:02d}"))
    return parsed


def _parse_pose(raw: str) -> dict[str, float]:
    parts = [p.strip() for p in raw.split(",")]
    if len(parts) != 5:
        raise argparse.ArgumentTypeError(
            f"Invalid --pose '{raw}'. Expected 5 comma-separated numbers: x,z,yaw,pitch,dist."
        )
    try:
        x, z, yaw, pitch, dist = (float(p) for p in parts)
    except ValueError as exc:
        raise argparse.ArgumentTypeError(
            f"Invalid --pose '{raw}'. All 5 values must be finite numbers."
        ) from exc
    if not all(math.isfinite(v) for v in (x, z, yaw, pitch, dist)):
        raise argparse.ArgumentTypeError("--pose values must be finite numbers.")
    if dist <= 0:
        raise argparse.ArgumentTypeError("--pose dist must be > 0.")
    return {"x": x, "z": z, "yaw": yaw, "pitch": pitch, "dist": dist}


def _parse_viewport(raw: str) -> tuple[int, int]:
    parts = raw.lower().split("x")
    if len(parts) != 2:
        raise argparse.ArgumentTypeError(f"Invalid --viewport '{raw}'. Expected WxH.")
    try:
        w, h = int(parts[0]), int(parts[1])
    except ValueError as exc:
        raise argparse.ArgumentTypeError(f"Invalid --viewport '{raw}'. Expected WxH.") from exc
    if w < 64 or h < 64:
        raise argparse.ArgumentTypeError("--viewport dimensions must be >= 64.")
    return w, h


def _paeth_predictor(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa = abs(p - a)
    pb = abs(p - b)
    pc = abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    if pb <= pc:
        return b
    return c


def analyze_png(path: str | Path) -> dict[str, Any]:
    """Verify a PNG screenshot is valid and non-blank using Python stdlib only.

    Decodes standard 8-bit RGB/RGBA PNGs (as emitted by Playwright Chromium)
    and computes sampled luminance variance and distinct color buckets.
    """
    data = Path(path).read_bytes()
    size_bytes = len(data)
    if size_bytes < 64 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return {
            "bytes": size_bytes,
            "validPng": False,
            "nonBlank": False,
            "reason": "Missing or invalid PNG signature",
        }

    pos = 8
    width = height = bit_depth = color_type = 0
    idat_chunks: list[bytes] = []
    while pos + 8 <= size_bytes:
        length, chunk_type = struct.unpack(">I4s", data[pos : pos + 8])
        pos += 8
        chunk_data = data[pos : pos + length]
        pos += length + 4  # skip CRC
        if chunk_type == b"IHDR" and len(chunk_data) >= 13:
            width, height, bit_depth, color_type = struct.unpack(">IIBB", chunk_data[:10])
        elif chunk_type == b"IDAT":
            idat_chunks.append(chunk_data)
        elif chunk_type == b"IEND":
            break

    result: dict[str, Any] = {
        "bytes": size_bytes,
        "width": width,
        "height": height,
        "validPng": width > 0 and height > 0 and bool(idat_chunks),
    }
    if not result["validPng"]:
        result["nonBlank"] = False
        result["reason"] = "Corrupt or empty PNG chunks"
        return result

    # Standard 8-bit RGB (2) or RGBA (6) pixel sampling
    if bit_depth == 8 and color_type in (2, 6):
        bpp = 3 if color_type == 2 else 4
        stride = width * bpp
        raw = zlib.decompress(b"".join(idat_chunks))
        prev_row = bytearray(stride)
        step_y = max(1, height // 45)
        step_x = max(1, width // 80)

        lumas: list[float] = []
        buckets: set[tuple[int, int, int]] = set()
        idx = 0
        for y in range(height):
            if idx + 1 + stride > len(raw):
                break
            flt = raw[idx]
            idx += 1
            cur = bytearray(raw[idx : idx + stride])
            idx += stride

            if flt == 1:  # Sub
                for i in range(bpp, stride):
                    cur[i] = (cur[i] + cur[i - bpp]) & 0xFF
            elif flt == 2:  # Up
                for i in range(stride):
                    cur[i] = (cur[i] + prev_row[i]) & 0xFF
            elif flt == 3:  # Average
                for i in range(stride):
                    left = cur[i - bpp] if i >= bpp else 0
                    cur[i] = (cur[i] + ((left + prev_row[i]) >> 1)) & 0xFF
            elif flt == 4:  # Paeth
                for i in range(stride):
                    left = cur[i - bpp] if i >= bpp else 0
                    up = prev_row[i]
                    up_left = prev_row[i - bpp] if i >= bpp else 0
                    cur[i] = (cur[i] + _paeth_predictor(left, up, up_left)) & 0xFF

            if y % step_y == 0:
                for x in range(0, width, step_x):
                    off = x * bpp
                    r, g, b = cur[off], cur[off + 1], cur[off + 2]
                    luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
                    lumas.append(luma)
                    buckets.add((r >> 4, g >> 4, b >> 4))
            prev_row = cur

        if lumas:
            mean = sum(lumas) / len(lumas)
            variance = sum((v - mean) ** 2 for v in lumas) / len(lumas)
            std = math.sqrt(variance)
            luma_range = max(lumas) - min(lumas)
            non_blank = (
                size_bytes > 4096
                and (std >= 2.0 or luma_range >= 12.0)
                and len(buckets) >= 3
            )
            result.update({
                "sampledPixels": len(lumas),
                "lumaMean": round(mean, 2),
                "lumaStd": round(std, 2),
                "lumaRange": round(luma_range, 2),
                "uniqueColorBuckets": len(buckets),
                "nonBlank": non_blank,
            })
            if not non_blank:
                result["reason"] = (
                    f"Canvas appears blank or single-color "
                    f"(bytes={size_bytes}, lumaStd={std:.2f}, range={luma_range:.2f}, buckets={len(buckets)})"
                )
            return result

    # Fallback if an unusual PNG bit depth / color type is encountered
    non_blank = size_bytes > 8192
    result["nonBlank"] = non_blank
    if not non_blank:
        result["reason"] = f"PNG size too small ({size_bytes} bytes)"
    return result


def _start_server(root_dir: str) -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(_QuietHTTPHandler, directory=root_dir)
    httpd = _QuietThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = int(httpd.server_address[1])
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def _make_route_handler(port: int, engine_override: str | None):
    local_prefix = f"http://127.0.0.1:{port}/"
    override_root = os.path.abspath(engine_override) if engine_override else None

    def handle_route(route) -> None:
        url = route.request.url
        if url.startswith("data:") or url.startswith("blob:"):
            route.continue_()
            return
        if not url.startswith(local_prefix):
            route.abort()
            return
        if override_root:
            rel_raw = url[len(local_prefix) :].split("?", 1)[0].split("#", 1)[0]
            rel_norm = os.path.normpath(rel_raw).lstrip("/")
            if (
                rel_norm
                and not rel_norm.startswith("..")
                and rel_norm.endswith((".js", ".css"))
                and os.path.basename(rel_norm) not in CAMPUS_PROTECTED_FILES
            ):
                cand = os.path.abspath(os.path.join(override_root, rel_norm))
                if cand.startswith(override_root + os.sep) and os.path.isfile(cand):
                    route.fulfill(path=cand)
                    return
        route.continue_()

    return handle_route


def _launch_chromium(playwright_ctx: Any) -> Any:
    """Launch Chromium with SwiftShader args, preferring the full chromium channel."""
    try:
        return playwright_ctx.chromium.launch(
            channel="chromium",
            headless=True,
            args=SWIFTSHADER_ARGS,
        )
    except Exception:
        return playwright_ctx.chromium.launch(
            headless=True,
            args=SWIFTSHADER_ARGS,
        )


def _run_tier(
    playwright_ctx: Any,
    *,
    port: int,
    tier: str,
    times: list[tuple[int, int, str]],
    out_dir: str,
    engine_override: str | None,
    pose: dict[str, float] | None,
    viewport: tuple[int, int],
    timeout_ms: int,
    settle_ms: int,
    time_settle_ms: int,
    extra_query: str,
    screenshot_mode: str = "canvas",
    max_attempts: int = 3,
) -> dict[str, Any]:
    """Run all requested time-of-day captures for a single graphics tier.

    Retries up to ``max_attempts`` times ONLY on transient SwiftShader crashes
    (i.e. when no pageerror/console.error occurred). Real runtime or shader
    errors are returned immediately without masking.
    """
    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        tier_errors: list[str] = []
        browser = _launch_chromium(playwright_ctx)
        try:
            page = browser.new_page(viewport={"width": viewport[0], "height": viewport[1]})
            if screenshot_mode == "page":
                page.add_init_script(_RAF_PAUSE_INIT_SCRIPT)
            if engine_override:
                page.route("**/*", _make_route_handler(port, engine_override))
            else:
                non_local_re = re.compile(
                    rf"^(?!http://127\.0\.0\.1:{port}/|data:|blob:)"
                )
                page.route(non_local_re, lambda route: route.abort())
            page.on("pageerror", lambda e: tier_errors.append(f"pageerror: {e}"))
            page.on(
                "console",
                lambda m: tier_errors.append(f"console.error: {m.text}")
                if m.type == "error"
                else None,
            )

            query = f"server=off&weather=off&gfx={tier}"
            if extra_query:
                query = f"{query}&{extra_query.lstrip('?&')}"
            url = f"http://127.0.0.1:{port}/index.html?{query}"

            page.goto(url, wait_until="commit", timeout=timeout_ms)
            page.wait_for_function(
                "() => !!(window.__g && window.__g.renderer && window.__g.player "
                "&& window.__g.scene && window.__g.renderer.info "
                "&& window.__g.renderer.info.render && window.__g.renderer.info.render.calls > 0)",
                polling=250,
                timeout=timeout_ms,
            )
            page.evaluate(
                "() => { const K = window.KRPG || window.__g; if (K && K.closeCard) K.closeCard(); }"
            )
            page.wait_for_timeout(settle_ms)

            if pose is not None:
                page.evaluate(
                    """(p) => {
                        const K = window.KRPG || window.__g;
                        const y = typeof K.hAt === 'function' ? K.hAt(p.x, p.z) : 0;
                        K.player.pos.set(p.x, y, p.z);
                        K.player.speed = 0;
                        K.player.yaw = p.yaw - Math.PI;
                        if (K.player.cam) {
                            K.player.cam.yaw = p.yaw;
                            K.player.cam.pitch = p.pitch;
                            K.player.cam.dist = p.dist;
                        }
                        if (typeof K.followShadow === 'function') {
                            K.followShadow(p.x, p.z);
                        }
                    }""",
                    pose,
                )
                page.wait_for_timeout(400)

            captures: list[dict[str, Any]] = []
            for hour, minute, label in times:
                err_start = len(tier_errors)
                page.evaluate(
                    """([h, m]) => {
                        const K = window.KRPG || window.__g;
                        if (K && K.clock) {
                            K.clock.pause && K.clock.pause();
                            K.clock.setTime && K.clock.setTime(h, m);
                        }
                    }""",
                    [hour, minute],
                )
                # campus-clock.js updates lighting every 0.25s of dt; wait for
                # multiple animation frames plus settle delay.
                page.wait_for_timeout(time_settle_ms)
                page.evaluate(
                    "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"
                )

                tag = label.replace(":", "")
                shot_path = os.path.join(out_dir, f"{tier}_{tag}.png")
                if screenshot_mode == "canvas":
                    data_url = page.evaluate(
                        """() => {
                            const K = window.__g || window.KRPG;
                            K.renderer.render(K.scene, K.camera);
                            return K.renderer.domElement.toDataURL('image/png');
                        }"""
                    )
                    _, b64 = data_url.split(",", 1)
                    Path(shot_path).write_bytes(base64.b64decode(b64))
                else:
                    page.evaluate("() => { window.__e2ePauseRAF = true; }")
                    try:
                        page.wait_for_timeout(150)
                        page.screenshot(path=shot_path, timeout=timeout_ms, animations="disabled")
                    finally:
                        page.evaluate("() => { window.__e2eResumeRAF && window.__e2eResumeRAF(); }")
                png_info = analyze_png(shot_path)

                metrics = page.evaluate(
                    """() => {
                        const K = window.KRPG || window.__g;
                        const R = K.renderer;
                        const info = R && R.info ? R.info : {};
                        const render = info.render || {};
                        const gm = window.GfxModern && typeof window.GfxModern.stats === 'function'
                            ? window.GfxModern.stats()
                            : null;
                        return {
                            schoolId: window.SCHOOL ? window.SCHOOL.id : null,
                            tier: K.tier ?? null,
                            buildings: Array.isArray(K.buildings) ? K.buildings.length : null,
                            calls: render.calls ?? null,
                            triangles: render.triangles ?? null,
                            programs: Array.isArray(info.programs) ? info.programs.length : null,
                            toneMapping: R ? R.toneMapping : null,
                            toneMappingExposure: R ? R.toneMappingExposure : null,
                            pixelRatio: R && typeof R.getPixelRatio === 'function' ? R.getPixelRatio() : null,
                            shadowAutoUpdate: R && R.shadowMap ? R.shadowMap.autoUpdate : null,
                            gfxModern: gm,
                            clockLabel: K.clock ? K.clock.label : null,
                            clockHour: K.clock ? K.clock.hour : null,
                            isNight: K.clock ? Boolean(K.clock.night) : null,
                            playerPos: K.player && K.player.pos
                                ? [
                                    Number(K.player.pos.x.toFixed(2)),
                                    Number(K.player.pos.y.toFixed(2)),
                                    Number(K.player.pos.z.toFixed(2)),
                                  ]
                                : null,
                            cameraPos: K.camera && K.camera.position
                                ? [
                                    Number(K.camera.position.x.toFixed(2)),
                                    Number(K.camera.position.y.toFixed(2)),
                                    Number(K.camera.position.z.toFixed(2)),
                                  ]
                                : null,
                            cameraFov: K.camera ? K.camera.fov : null,
                        };
                    }"""
                )

                step_errors = tier_errors[err_start:]
                captures.append({
                    "tier": tier,
                    "time": label,
                    "screenshot": shot_path,
                    "screenshotCheck": png_info,
                    "errors": step_errors,
                    **metrics,
                })

            return {
                "tier": tier,
                "attempts": attempt,
                "errors": tier_errors,
                "captures": captures,
            }
        except Exception as exc:
            last_exc = exc
            if tier_errors:
                # Real runtime/shader error occurred; do not mask it by retrying.
                return {
                    "tier": tier,
                    "attempts": attempt,
                    "errors": tier_errors + [f"exception: {exc}"],
                    "captures": [],
                }
            if attempt == max_attempts:
                return {
                    "tier": tier,
                    "attempts": attempt,
                    "errors": [f"SwiftShader failure after {max_attempts} attempts: {exc}"],
                    "captures": [],
                }
            print(
                f"[verify_gfx_e2e] Transient SwiftShader retry {attempt}/{max_attempts} "
                f"for tier={tier}: {exc}",
                file=sys.stderr,
            )
        finally:
            browser.close()

    return {
        "tier": tier,
        "attempts": max_attempts,
        "errors": [f"Unexpected failure: {last_exc}"],
        "captures": [],
    }


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Headless Playwright SwiftShader E2E visual & performance verifier "
            "for univ-rpg-template and synced national university campus repos."
        )
    )
    parser.add_argument(
        "--root",
        default=DEFAULT_ROOT,
        help=f"Campus repo directory to serve (default: {DEFAULT_ROOT}).",
    )
    parser.add_argument(
        "--engine-override",
        default=None,
        help=(
            "Optional engine directory (e.g. univ-rpg-template) whose .js/.css files "
            "override matching engine assets via page.route() while preserving per-campus data."
        ),
    )
    parser.add_argument(
        "--tiers",
        type=_parse_tiers,
        default=_parse_tiers("mid"),
        help="Comma-separated graphics tiers from {low,mid,high} (default: mid).",
    )
    parser.add_argument(
        "--times",
        type=_parse_times,
        default=_parse_times("14:00,18:00,21:30"),
        help="Comma-separated HH:MM times of day (default: 14:00,18:00,21:30).",
    )
    parser.add_argument(
        "--out",
        default=DEFAULT_OUT,
        help=f"Output directory for screenshots and report.json (default: {DEFAULT_OUT}).",
    )
    parser.add_argument(
        "--pose",
        type=_parse_pose,
        default=None,
        help="Optional deterministic camera pose as x,z,yaw,pitch,dist (radians/metres).",
    )
    parser.add_argument(
        "--max-calls",
        type=int,
        default=None,
        help="Optional maximum draw-call budget assertion per capture.",
    )
    parser.add_argument(
        "--viewport",
        type=_parse_viewport,
        default=(1280, 720),
        help="Browser viewport WxH (default: 1280x720).",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=90000,
        help="Navigation, world-ready, and screenshot timeout in ms (default: 90000).",
    )
    parser.add_argument(
        "--settle-ms",
        type=int,
        default=1200,
        help="Post-load settle delay in ms before first capture (default: 1200).",
    )
    parser.add_argument(
        "--time-settle-ms",
        type=int,
        default=800,
        help="Delay in ms after KRPG.clock.setTime before screenshot (default: 800).",
    )
    parser.add_argument(
        "--extra-query",
        default="",
        help="Optional extra query parameters appended to index.html (e.g. 'post=0&drs=0').",
    )
    parser.add_argument(
        "--screenshot-mode",
        choices=("canvas", "page"),
        default="canvas",
        help=(
            "Capture mode: 'canvas' (default, synchronous WebGL framebuffer PNG "
            "readback immune to SwiftShader compositor hangs) or 'page' (full DOM)."
        ),
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    root_dir = os.path.abspath(args.root)
    if not os.path.isdir(root_dir) or not os.path.isfile(os.path.join(root_dir, "index.html")):
        print(f"ERROR: --root '{root_dir}' must be a directory containing index.html.", file=sys.stderr)
        return 2

    engine_override = os.path.abspath(args.engine_override) if args.engine_override else None
    if engine_override is not None and not os.path.isdir(engine_override):
        print(f"ERROR: --engine-override '{engine_override}' is not a directory.", file=sys.stderr)
        return 2

    if args.max_calls is not None and args.max_calls <= 0:
        print("ERROR: --max-calls must be a positive integer.", file=sys.stderr)
        return 2

    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)

    httpd, port = _start_server(root_dir)
    tier_results: list[dict[str, Any]] = []
    try:
        with sync_playwright() as p:
            for tier in args.tiers:
                res = _run_tier(
                    p,
                    port=port,
                    tier=tier,
                    times=args.times,
                    out_dir=out_dir,
                    engine_override=engine_override,
                    pose=args.pose,
                    viewport=args.viewport,
                    timeout_ms=args.timeout,
                    settle_ms=args.settle_ms,
                    time_settle_ms=args.time_settle_ms,
                    extra_query=args.extra_query,
                    screenshot_mode=args.screenshot_mode,
                )
                tier_results.append(res)
    finally:
        httpd.shutdown()
        httpd.server_close()

    all_errors: list[str] = []
    budget_failures: list[str] = []
    blank_failures: list[str] = []
    flat_captures: list[dict[str, Any]] = []

    for tr in tier_results:
        for err in tr["errors"]:
            all_errors.append(f"[{tr['tier']}] {err}")
        for cap in tr["captures"]:
            flat_captures.append(cap)
            if not cap["screenshotCheck"].get("nonBlank", False):
                reason = cap["screenshotCheck"].get("reason", "blank canvas")
                blank_failures.append(f"[{cap['tier']} {cap['time']}] {reason}")
            calls = cap.get("calls")
            if args.max_calls is not None:
                if calls is None or calls > args.max_calls:
                    budget_failures.append(
                        f"[{cap['tier']} {cap['time']}] calls={calls} exceeds --max-calls={args.max_calls}"
                    )

    passed = (
        len(all_errors) == 0
        and len(budget_failures) == 0
        and len(blank_failures) == 0
        and len(flat_captures) == len(args.tiers) * len(args.times)
    )

    report = {
        "timestamp": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "root": root_dir,
        "engineOverride": engine_override,
        "tiers": args.tiers,
        "times": [t[2] for t in args.times],
        "pose": args.pose,
        "viewport": {"width": args.viewport[0], "height": args.viewport[1]},
        "maxCalls": args.max_calls,
        "passed": passed,
        "errorCount": len(all_errors),
        "errors": all_errors,
        "blankFailures": blank_failures,
        "budgetFailures": budget_failures,
        "results": tier_results,
    }

    report_path = os.path.join(out_dir, "report.json")
    with open(report_path, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)

    # Concise CLI summary
    print(f"REPORT: {report_path}")
    for cap in flat_captures:
        sc = cap["screenshotCheck"]
        print(
            f"  [{cap['tier']} {cap['time']}] "
            f"calls={cap['calls']} tris={cap['triangles']} progs={cap['programs']} "
            f"tm={cap['toneMapping']} pr={cap['pixelRatio']} "
            f"shadowAuto={cap['shadowAutoUpdate']} "
            f"png={sc.get('bytes')}B lumaStd={sc.get('lumaStd')} nonBlank={sc.get('nonBlank')}"
        )
    print(f"ERRORS: {len(all_errors)}")
    if all_errors:
        for err in all_errors[:10]:
            print(f"  ERROR: {err}", file=sys.stderr)
        if len(all_errors) > 10:
            print(f"  ... and {len(all_errors) - 10} more error(s)", file=sys.stderr)
    for bf in blank_failures:
        print(f"  BLANK: {bf}", file=sys.stderr)
    for cf in budget_failures:
        print(f"  BUDGET: {cf}", file=sys.stderr)

    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
