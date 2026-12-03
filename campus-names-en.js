/* campus-names-en.js: campus.json 에 영어 이름(en)이 없는 건물에 영어판(?lang=en)용 이름을 지어 준다.
   흔한 낱말(대학, 호관, 도서관, 기숙사...)은 사전으로 옮기고, 고유 이름은 국어의 로마자 표기법 규칙으로 적는다.
   학교가 손으로 넣은 en 은 건드리지 않는다. 화면에 보이는 한국어 이름도 그대로다. main.js 가 campus.json 을 받은 직후 부른다.
   API: window.CampusNamesEn(D) → 채운 수, window.CampusNamesEn.nameOf("자연대 6호관") → "Natural Sciences Bldg 6" */
(function () {
  "use strict";
  // 로마자 표기(음절 단위, 받침 뒤 소리 이어짐은 간단히만)
  const I = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"];
  const V = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu", "eu", "ui", "i"];
  const F = ["", "k", "k", "k", "n", "n", "n", "t", "l", "k", "m", "l", "l", "l", "p", "l", "m", "p", "p", "t", "t", "ng", "t", "t", "k", "t", "p", "t"];
  function roman(s) {
    let out = "", prevF = "";
    for (const ch of s) {
      const c = ch.charCodeAt(0) - 0xac00;
      if (c < 0 || c > 11171) { out += prevF + ch; prevF = ""; continue; }
      const i = Math.floor(c / 588), v = Math.floor((c % 588) / 28), f = c % 28;
      let ini = I[i];
      if (prevF) {
        if (ini === "") { ini = prevF === "ng" ? "ng" : prevF === "l" ? "r" : prevF === "k" ? "g" : prevF === "t" ? "d" : prevF === "p" ? "b" : prevF; prevF = ""; }
        else if (prevF === "l" && ini === "r") { prevF = "l"; ini = "l"; }
        out += prevF; prevF = "";
      }
      out += ini + V[v]; prevF = F[f];
    }
    return out + prevF;
  }
  const cap = w => w ? w[0].toUpperCase() + w.slice(1) : w;
  // 학과, 단과대학 줄임말
  const FIELD = {
    "인문": "Humanities", "인문과학": "Humanities", "사회과학": "Social Sciences", "사회": "Social Sciences", "자연과학": "Natural Sciences", "자연": "Natural Sciences",
    "공과": "Engineering", "공학": "Engineering", "공": "Engineering", "경상": "Business and Economics", "경영": "Business", "상과": "Commerce", "경제": "Economics",
    "법과": "Law", "법학": "Law", "법": "Law", "의과": "Medicine", "의학": "Medicine", "의": "Medicine", "치과": "Dentistry", "치의학": "Dentistry", "약학": "Pharmacy", "약": "Pharmacy",
    "간호": "Nursing", "사범": "Education", "교육": "Education", "농생": "Agriculture and Life Sciences", "농업생명과학": "Agriculture and Life Sciences", "농과": "Agriculture", "농업": "Agriculture", "농": "Agriculture",
    "수의과": "Veterinary Medicine", "수의": "Veterinary Medicine", "예술": "Arts", "미술": "Fine Arts", "음악": "Music", "생활과학": "Human Ecology", "생과": "Human Ecology",
    "해양과학": "Ocean Sciences", "해양": "Ocean", "수산": "Fisheries", "체육": "Sports Science", "생명과학": "Life Sciences", "생명": "Life Sciences", "과학": "Science",
    "전자정보": "Electronics and Information", "전자": "Electronics", "정보": "Information", "컴퓨터": "Computer", "산업": "Industry", "환경": "Environment", "디자인": "Design",
    "생물": "Biology", "화학": "Chemistry", "물리": "Physics", "수학": "Mathematics", "건축": "Architecture", "기계": "Mechanical Engineering", "조형": "Formative Arts", "행정": "Public Administration",
    "국제": "International", "과학기술": "Science and Technology", "기계기술": "Mechanical Technology", "교수": "Faculty", "교수연구": "Faculty Research", "정보전산": "Computing", "창업": "Startup", "연구": "Research", "실험": "Laboratory", "융합": "Convergence", "첨단": "Advanced", "테크노": "Techno", "글로벌": "Global", "디지털": "Digital", "벤처": "Venture", "야외음악": "Outdoor Music", "역": "Station"
  };
  // 이름 전체가 이것이면 그대로
  const WHOLE = {
    "도서관": "Library", "중앙도서관": "Central Library", "학생회관": "Student Center", "제1학생회관": "Student Center 1", "제2학생회관": "Student Center 2", "대학본부": "Administration Building", "본부": "Administration Building", "본관": "Main Building",
    "체육관": "Gymnasium", "실내체육관": "Indoor Gymnasium", "대강당": "Main Auditorium", "강당": "Auditorium", "기숙사": "Dormitory", "생활관": "Residence Hall", "학생생활관": "Residence Hall",
    "남기숙사": "Men's Dormitory", "여기숙사": "Women's Dormitory", "식당": "Cafeteria", "학생식당": "Student Cafeteria", "보건소": "Health Center", "보건진료소": "Health Center",
    "온실": "Greenhouse", "노천극장": "Open-air Theater", "박물관": "Museum", "기념관": "Memorial Hall", "국제관": "International Hall", "산학협력관": "Industry Cooperation Hall",
    "산학협동관": "Industry Cooperation Hall", "공동실험실습관": "Joint Lab Building", "농협": "NongHyup Bank", "우체국": "Post Office", "경비실": "Security Office", "관리소": "Management Office", "상가": "Shopping Arcade", "정문": "Main Gate", "후문": "Back Gate",
    "교회": "Church", "본당": "Main Sanctuary", "유치원": "Kindergarten", "편의점": "Convenience Store", "아파트": "Apartments", "어린이집": "Daycare Center", "과학동": "Science Building", "학습동": "Learning Building",
    "창업지원관": "Startup Support Center", "벤처창업관": "Venture Startup Center", "공학관": "Engineering Hall", "미술관": "Art Museum", "클린룸": "Clean Room", "클린룸동": "Clean Room Building", "인문관": "Humanities Hall"
  };
  // 끝말(접미사). 길이가 긴 것부터 맞춘다. 함수는 앞부분(번역된 것)을 받아 문장을 만든다
  const SUF = [
    ["도서관", a => a + " Library"], ["학생회관", a => a + " Student Center"], ["기숙사", a => a + " Dormitory"], ["생활관", a => a + " Residence Hall"], ["체육관", a => a + " Gymnasium"],
    ["연구소", a => a + " Research Institute"], ["연구원", a => a + " Research Institute"], ["연구동", a => a + " Research Building"], ["실험동", a => a + " Laboratory Building"], ["실습관", a => a + " Practice Hall"],
    ["센터", a => a + " Center"], ["빌딩", a => a + " Building"], ["상가", a => a + " Shopping Arcade"], ["시장", a => a + " Market"], ["오피스텔", a => a + " Officetel"], ["플라자", a => a + " Plaza"], ["아파트", a => a + " Apartments"], ["유치원", a => a + " Kindergarten"], ["초등학교", a => a + " Elementary School"], ["중학교", a => a + " Middle School"], ["고등학교", a => a + " High School"], ["교회", a => a + " Church"], ["병원", a => a + " Hospital"], ["강당", a => a + " Auditorium"], ["식당", a => a + " Cafeteria"], ["대학원", a => "Graduate School of " + a], ["대학교", a => a + " University"],
    ["어학원", a => a + " Language Institute"], ["회관", a => a + " Hall"], ["대학", a => "College of " + a], ["대", a => "College of " + a], ["관", a => a + " Hall"], ["동", a => a + " Building"], ["원", a => a + " Institute"], ["당", a => a + " Hall"]
  ];
  const field = s => FIELD[s] || null;
  function word(w) {
    if (WHOLE[w]) return WHOLE[w];
    let m;
    if ((m = w.match(/^제?(\d+)(?:호관|호|관|동)$/))) return "Bldg " + m[1];                       // 6호관, 102동, 제2관
    if ((m = w.match(/^(\d+)주년$/))) return m[1] + "th Anniversary";
    if ((m = w.match(/^제(\d+)([가-힣]{2,})$/))) return word(m[2]) + " " + m[1];                     // 제2도서관, 제9공학관
    if ((m = w.match(/^([가-힣]{2,})([A-Z])$/))) return word(m[1]) + " " + m[2];                       // 상학관A
    if ((m = w.match(/^([A-Za-z])동$/))) return "Bldg " + m[1].toUpperCase();                     // A동
    if ((m = w.match(/^([가-힣]+?)(대학|대)?(\d+)호관$/))) return (field(m[1]) || cap(roman(m[1]))) + " Bldg " + m[3]; // 농생5호관, 사범대학2호관
    if ((m = w.match(/^([가-힣]+?)(\d+)(관|동)$/))) return (field(m[1]) || cap(roman(m[1]))) + " " + m[2];            // 전자정보3관
    if (!/[가-힣]/.test(w)) return w;
    if (field(w)) return field(w);
    for (const [suf, f] of SUF) {
      if (w.length > suf.length && w.endsWith(suf)) {
        const stem = w.slice(0, -suf.length);
        if (suf === "대" && !field(stem)) continue; // "대"로 끝나는 고유 이름(예: 청운대)은 단과대학이 아니다
        const t = field(stem) || WHOLE[stem] || cap(roman(stem));
        return f(t);
      }
    }
    return cap(roman(w));
  }
  function name(n) {
    const S = window.SCHOOL || {}, full = S.full?.[0], short = S.short?.[0];
    let s = String(n).replace(/^\d+;\s*/, "").replace(/제\s+(\d)/g, "제$1").trim();
    // 우리 학교 이름이 앞에 붙은 것은 떼어 낸다(경북대학교 약학대학 → 약학대학)
    for (const pre of [full, short, full && full.replace(/^국립/, "")]) if (pre && s.startsWith(pre + " ")) { s = s.slice(pre.length + 1); break; }
    return s.split(/(\s+|[()\[\],\u00b7/-])/).map(t => /[가-힣]/.test(t) ? word(t) : t).join("").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
  }
  function fill(D) {
    let n = 0;
    for (const b of D?.b || []) if (b.n && !b.en && /[가-힣]/.test(b.n)) { b.en = name(b.n); b.enAuto = true; n++; }
    return n;
  }
  fill.nameOf = name; fill.roman = roman;
  window.CampusNamesEn = fill;
})();
