# 캠퍼스 RPG 멀티플레이 서버

학교 RPG 여러 곳(지거국 9곳, 국립대, 과학기술원 등)이 함께 쓰는 서버 하나. 방 코드 앞에 학교 id가 붙어서(`kyungpook-campus`) 학교끼리 섞이지 않는다. 방마다 최대 16명. 규칙은 KAIST RPG 서버(room.js)를 그대로 쓴다: 위치 중계, 차 점유(한 차에 한 운전자), 플레이어끼리 주먹의 거리와 간격, 체력과 부활, 방장이 행인과 교통을 돌리고 나가면 넘긴다.

## Cloudflare에 올리기(한 번)
1. Cloudflare 대시보드 → Workers & Pages → Create → **Import a repository** → `yj-yu/univ-rpg-template`, Root directory `server`.
2. 이름은 `univ-world`(wrangler.toml). 주소가 `https://univ-world.<계정>.workers.dev`가 된다.
3. 각 게임의 `config.js` 기본값이 `wss://univ-world.youngjae4yu.workers.dev/ws`다. 주소가 다르면 저장소 Actions 변수 `UNIV_SERVER`에 넣는다.

## 내 컴퓨터에서
```sh
npm ci --prefix server
npm start --prefix server   # http://localhost:8787 (게임과 /ws)
npm test --prefix server
```

## 사진 게시판(/photos)
- `GET /photos?school=&before=&limit=` 목록, `GET /photos/<id>.jpg` 그림, `POST /photos` 올리기, `POST /photos/<id>/delete` 지우기(`{del}` 올린 사람 토큰 또는 `{key}` 관리자), `POST /photos/<id>/report` 신고.
- 저장은 PhotoWall Durable Object(SQLite)라 따로 만들 것이 없다. 관리자 지우기를 쓰려면 Cloudflare 대시보드 → univ-world → Settings → Variables and Secrets에 `PHOTO_ADMIN`을 비밀값(12자 이상)으로 넣는다. 숨겨진 사진까지 보려면 `GET /photos?all=1&key=...`.

## 지금 접속자와 이번 주 방문(/presence)
- `GET /presence` → `{n, schools:{학교 id:n}, week:{id, visits:{학교 id:n}, total}}`. 허브(yj-yu/univ-rpg)가 30초마다 읽는다. 방문은 ChatHub의 SQLite에 4주만 둔다.
