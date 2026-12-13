/* =========================================================
   대신하는 사물 — 공통 스크립트
   구역: 설정값 · 유틸(데이터 로드/localStorage) · 첫 화면(3D 책·책등) ·
         읽기 화면 · 사물 화면 (3·4단계에서 채움)
   ========================================================= */

/* ---------- 설정값 (여기서 숫자만 바꾸면 전체에 반영) ---------- */
const CONFIG = {
  // widthMM/heightMM/thicknessMM/signatureCount/stitchCount 는 data/book.json
  // 의 meta 가 있으면 Util.applyBookMeta() 가 덮어쓴다 — 여기 적힌 값은
  // book.json 을 못 불러왔을 때만 쓰는 비상용 기본값
  book: {
    widthMM: 100,
    heightMM: 210,
    thicknessMM: 12, // 책등 전체 두께(표지 두 장 포함)
    coverThicknessMM: 1.5, // 표지 한 장 두께 — 책배 사진이 들어갈 가운데 영역 폭 계산에 씀(책등 자체는 노출 사철이 위아래 끝까지 이어져서 안 씀)
    signatureCount: 8, // 접장 수 — 노출 사철 세로 결이 책등 전체 높이(210mm)에 끊김 없이 이만큼 균등 분할되어 이어짐
    stitchCount: 7, // 실 묶음(스티치) 수 — 책등 전체 높이에 고르게 분포
    stitchInsetMM: 10, // 맨 위/아래 실이 책등 끝에서 떨어진 거리(mm) — 나머지 실은 그 사이에 균등 분포
    stitchColor: "#ffffff",
    paperColor: "#f2efe6",
  },
  photos: {
    perRow: 4, // 사진 화면 격자 한 줄에 놓을 사진 수 — 3으로 바꾸면 references/photo-grid.png 레퍼런스처럼 한 줄에 3장
  },
  rotation: {
    // 회전·스냅 시간은 여기 숫자만 바꾸면 끝 — initHomeBook() 이 시작할 때
    // 이 값들을 css 변수(--book-rotate-duration 등)에 그대로 옮겨 적는다
    fullTurnMs: 4800, // 한 바퀴 회전 시간
    snapMs: 900, // 끌어서 돌리다 놓았을 때 가장 가까운 면으로 스냅하는 시간(회전과 같은 비율로 느림)
    openSnapMs: 450, // 두 번 클릭으로 펼칠 때 정면으로 스냅하는 시간 — 각도 차가 작아 빠르게 유지(회전 속도와 무관)
    openMs: 500, // 펼치기 연출 시간
    restAngle: 25, // 기본 자세(3/4 각도) — 양수여야 책등이 왼쪽에 보임
    dragDegPerPx: 0.35, // 드래그 1px 당 회전 각도
  },
  doubleClickMs: 300, // 더블클릭 판정 시간
  dragThresholdPx: 6, // 이 이상 움직이면 클릭이 아니라 드래그로 간주
  hintDelayMs: 600,
  hintVisibleMs: 4000,
  pageTurn: {
    pdfPath: "../pdf/book-web.pdf",
    // 클릭으로 넘길 때: 커서를 스스로 끄는 것처럼 꾸며서 StPageFlip 에게 넘긴다
    // (실제 종이 접힘·그림자는 전부 라이브러리 기본 동작) —
    // 0 -> riseProgress 까지 빠르게, riseProgress -> pauseProgress 까지 느리게
    // 머무르듯 더 움직이고, 그 다음은 라이브러리의 기본 마무리 애니메이션(finishMs)에 맡긴다
    riseMs: 300, // 클릭 넘김: 처음 들리는 빠른 구간
    riseProgress: 0.45, // 그 구간이 끝나는 지점(전체 넘김 거리 대비 0~1)
    pauseMs: 1000, // 클릭 넘김: 절반 들린 채로 아주 천천히 더 움직이는 구간
    pauseProgress: 0.85, // 그 구간이 끝나는 지점 — 여기서부터 라이브러리에 맡김
    finishMs: 500, // 클릭 넘김: 라이브러리가 마지막을 휙 마무리하는 시간
    dragFinishMs: 1000, // 끌어서 넘기다 놓았을 때, 라이브러리가 마무리하는 시간
    quickMs: 260, // 키보드·진행 막대·목차로 넘길 때 (기존 속도 유지)
  },
};

/* ---------- 공통 유틸 ---------- */
const Util = {
  dataUrl(name, version) {
    // index.html(맨 위)과 pages/*.html(한 단계 아래)이 이 스크립트를 같이 쓰므로,
    // 지금 보고 있는 쪽 깊이에 맞춰 data/ 로 가는 상대경로를 고른다
    const prefix = location.pathname.includes("/pages/") ? "../data/" : "data/";
    const url = new URL(`${prefix}${name}`, document.baseURI);
    if (version) url.searchParams.set("v", version);
    return url.href;
  },
  async loadJSON(name, version) {
    // cache: "no-cache" 로 매번 서버에 다시 확인하게 함 -- 캐시만 쓰면 data/*.json을
    // 고쳐도 브라우저가 예전 버전을 계속 들고 있어, 새로고침해도 그대로인 문제가 생김.
    // version을 넘기면 ?v=에도 실려서, 서버가 캐시 헤더를 세게 걸어 둔
    // 경우에도 일반 새로고침만으로 새 파일을 받게 된다
    const res = await fetch(Util.dataUrl(name, version), { cache: "no-cache" });
    if (!res.ok) throw new Error(`${name} 로드 실패`);
    return res.json();
  },
  /* data/book.json 의 meta(판형·쪽수·책등 두께·표지 두께·접장/실 수)를
     CONFIG.book과 화면에 반영한다. 모든 화면(index/read/objects/info)이
     시작할 때 한 번만 부른다 — "100, 210, 104, 12, 1.5" 같은 값을 다시는
     코드에 직접 안 적기 위함 */
  applyBookMeta(meta) {
    if (!meta) return;
    const root = document.documentElement.style;
    if (meta.format) {
      root.setProperty("--book-width-mm", meta.format.widthMM);
      root.setProperty("--book-height-mm", meta.format.heightMM);
      CONFIG.book.widthMM = meta.format.widthMM;
      CONFIG.book.heightMM = meta.format.heightMM;
    }
    if (meta.spineThicknessMM != null) {
      root.setProperty("--book-thickness-mm", meta.spineThicknessMM);
      CONFIG.book.thicknessMM = meta.spineThicknessMM;
    }
    if (meta.coverThicknessMM != null) {
      root.setProperty("--book-cover-mm", meta.coverThicknessMM);
      CONFIG.book.coverThicknessMM = meta.coverThicknessMM;
    }
    if (meta.signatureCount != null) CONFIG.book.signatureCount = meta.signatureCount;
    if (meta.stitchCount != null) CONFIG.book.stitchCount = meta.stitchCount;
    if (meta.stitchInsetMM != null) CONFIG.book.stitchInsetMM = meta.stitchInsetMM;
    if (meta.foreEdgeImage) {
      // book3d는 index.html(맨 위)에만 있으므로 back cover 이미지처럼
      // 접두사 없이 그대로 씀
      const foreEdgeImg = document.querySelector(".book3d__face--foredge img");
      if (foreEdgeImg) foreEdgeImg.src = meta.foreEdgeImage;
    }

    if (meta.format && meta.pageCount != null) {
      // 정보 표·발표 자료에 보이는 판형·쪽수 글자는 표기용 값
      // (meta.displayFormat/meta.displayPageCount)을 쓴다 — 판형은 아직
      // PDF가 그 판형으로 안 바뀌어서, 쪽수는 책이 아직 완성 전이라 "128쪽
      // 내외"처럼 확정 안 된 글자로 적어 둬서 실제 값(meta.format,
      // meta.pageCount — 3D 책 비율·읽기 화면·뒤표지 이미지가 쓰는 값)과
      // 다를 수 있다. 표기용 값이 없으면 실제 값을 그대로 씀
      const displayFormat = meta.displayFormat || meta.format;
      const displayPageCount = meta.displayPageCount || `${meta.pageCount}쪽`;
      const label = `${displayFormat.widthMM}×${displayFormat.heightMM}mm, ${displayPageCount}`;
      document.querySelectorAll(".book-format-label").forEach((el) => {
        el.innerHTML = Util.formatTextBlock(label);
      });

      // 뒤표지 이미지 파일명(마지막 쪽 번호)도 쪽수에 맞춰 바뀜 — 앞표지는
      // 항상 1쪽이라 "001.webp" 그대로 둬도 됨
      const backCoverImg = document.querySelector(".book3d__face--back img");
      if (backCoverImg) {
        const n = String(meta.pageCount).padStart(3, "0");
        backCoverImg.src = `images/pages/full/${n}.webp`;
      }
    }
  },
  storageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  storageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* 저장 불가 환경(사생활 보호 모드 등) — 조용히 무시 */
    }
  },
  prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  },
  /* .text-block 글 전용: 원본 줄바꿈/글자는 그대로 두고, 끊기면 안 되는
     덩어리(URL, "318×455×418mm" 같은 숫자+단위, "(PaTI)"/"(代身)" 같은
     괄호 안 내용)만 nowrap 으로 묶고, 영문 단어는 <span lang="en"> 으로
     감싸서 CSS 쪽 hyphens: auto 가 그 단어에만 적용되게 한다(문서 lang 이
     "ko"라 영문 하이픈 분할은 lang 을 영어로 명시해야 동작함). 나머지(한글
     등)는 그대로 둬서 기본 글자 단위 줄바꿈이 적용되게 한다 —
     "파주타이포그라피배곳(PaTI)"처럼 괄호 앞 한글 단어까지 통째로 안 묶는
     게 중요하다(그러면 그 긴 덩어리 하나가 끊을 자리를 너무 많이 없앰).
     단, "우산꽂이(2024),"처럼 낱말 바로 뒤에 연도가 붙는 경우는 예외로
     낱말까지 통째로 묶는다 — 연도만 다음 줄로 넘어가 앞 낱말과 떨어지면
     보기 이상해지기 때문(나머지 괄호는 line-break: strict 가 여는/닫는
     괄호 바로 옆에서는 안 끊기게 이미 막아 주므로, 괄호 "안" 내용만
     보호하면 충분함) */
  formatTextBlock(raw) {
    if (!raw) return "";
    const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const TOKEN_RE =
      /(https?:\/\/[^\s]+|www\.[^\s]+)|([가-힣]+\(\d{4}\)[,.]?)|(\([^\s()]*\))|(\d[\d.,×xX\-–~]*\d(?:[A-Za-z가-힣%]+)?|\d[A-Za-z가-힣%]*)|([A-Za-z][A-Za-z'-]*)/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = TOKEN_RE.exec(raw))) {
      if (m.index > last) out += escapeHtml(raw.slice(last, m.index));
      const [, url, yearWord, paren, num, latin] = m;
      if (url || yearWord || paren || num) {
        out += `<span class="text-block__nowrap">${escapeHtml(url || yearWord || paren || num)}</span>`;
      } else if (latin) {
        out += `<span lang="en">${escapeHtml(latin)}</span>`;
      }
      last = TOKEN_RE.lastIndex;
    }
    out += escapeHtml(raw.slice(last));
    return out;
  },
  /* 발표 자료 전용 — formatTextBlock()과 같은 틀에, 슬라이드 글에서 줄
     사이로 끊기면 안 되는 덩어리를 더 추가해 감싼다: 〈책 제목〉, 곧은
     따옴표가 아니라 둥근 따옴표(‘ ’/“ ”)로 묶인 말, 사물 이름(긴 것부터
     — "우산꽂이"가 "접이식 우산꽂이" 뒤에 오면 짧은 쪽이 먼저 걸려
     "접이식"만 떨어져 나가므로 순서가 중요함), 이름, mm·T·쪽 단위가
     붙은 숫자. 인용문처럼 한 줄에 다 안 들어갈 수 있는 긴 따옴표 묶음은
     통째로 nowrap 하면 넘치므로, 여는/닫는 따옴표만 바로 옆 단어에
     붙이고(단어 2개 이하면 어차피 짧으니 통째로 묶음) 가운데는 평소처럼
     줄바꿈을 허용한다. 닫는 따옴표 바로 뒤에 붙는 조사(예: '사물'로, 공백
     없음)는 한글이라 word-break:keep-all 이 못 막아서(조사 앞에 공백이
     없어도 브라우저가 닫는 따옴표 다음은 줄바꿈 자리로 보기 때문) 따옴표
     뒤에 붙은 한글 토막까지 같이 nowrap 에 넣는다 */
  formatSlideText(raw) {
    if (!raw) return "";
    // "세워지는 곳 — 우산꽂이"가 두 줄이 될 때 줄이 "—"로 시작하지 않게 —
    // "—" 앞 공백만 줄바꿈 없는 공백으로 바꿔 "곳"과 "—"를 묶고, "—" 뒤
    // 공백은 그대로 둬서 "우산꽂이"가 다음 줄로 넘어갈 자리를 남긴다
    raw = raw.replace(/ —/g, " —");
    const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const TOKEN_RE =
      /([‘“][^’”]*[’”])([가-힣]*)|(〈[^〉]*〉)|(접이식\s*우산꽂이|등받이\s*없는\s*의자|책버팀개|우산꽂이)|(김다정\.리엔)|(\d+(?:\.\d+)?\s*[×x]\s*\d+(?:\.\d+)?(?:\s*[×x]\s*\d+(?:\.\d+)?)?\s*mm)|(합판\s*\d+T)|(\d+쪽)|(\d+-[가-힣]+)|(https?:\/\/[^\s]+|www\.[^\s]+)|(\([^\s()]*\))|(\d[\d.,×xX\-–~]*\d(?:[A-Za-z가-힣%]+)?|\d[A-Za-z가-힣%]*)|([A-Za-z][A-Za-z'-]*)/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = TOKEN_RE.exec(raw))) {
      if (m.index > last) out += escapeHtml(raw.slice(last, m.index));
      const [, quote, trailing, angle, objName, personName, dims, material, pages, hyphenWord, url, paren, num, latin] = m;
      if (quote) {
        const openMark = quote[0];
        const closeMark = quote[quote.length - 1];
        const inner = quote.slice(1, -1);
        const words = inner.split(" ");
        if (words.length <= 2) {
          out += `<span class="text-block__nowrap">${escapeHtml(quote + trailing)}</span>`;
        } else {
          const first = words[0];
          const middle = words.slice(1, -1).join(" ");
          const lastWord = words[words.length - 1];
          out += `<span class="text-block__nowrap">${escapeHtml(openMark + first)}</span>`;
          out += middle ? ` ${escapeHtml(middle)} ` : " ";
          out += `<span class="text-block__nowrap">${escapeHtml(lastWord + closeMark + trailing)}</span>`;
        }
      } else if (angle || objName || personName || dims || material || pages || hyphenWord || url || paren || num) {
        const text = angle || objName || personName || dims || material || pages || hyphenWord || url || paren || num;
        out += `<span class="text-block__nowrap">${escapeHtml(text)}</span>`;
      } else if (latin) {
        out += `<span lang="en">${escapeHtml(latin)}</span>`;
      }
      last = TOKEN_RE.lastIndex;
    }
    out += escapeHtml(raw.slice(last));
    return out;
  },
  /* 정적 HTML에 이미 박혀 있는 영문·숫자("PaTI", "2026" 등)까지 찾아서
     formatTextBlock()과 같은 규칙으로 감싼다. 페이지 로드 시 한 번만 돌리면
     되는, 더는 안 바뀌는 글(상단 정보 표, 정보 화면 콜로폰 등)에 씀 — JS가
     계속 다시 쓰는 글(장 첫 문단, 사물 캡션 등)은 각자 formatTextBlock()을
     직접 불러서 매번 새로 감싸므로 여기 대상이 아니다 */
  autoWrapEnglish(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !/[A-Za-z0-9]/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        for (let p = node.parentElement; p && p !== root.parentElement; p = p.parentElement) {
          if (p.tagName === "SCRIPT" || p.tagName === "STYLE" || p.lang === "en" || p.classList.contains("text-block__nowrap")) {
            return NodeFilter.FILTER_REJECT;
          }
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const targets = [];
    let node;
    while ((node = walker.nextNode())) targets.push(node);
    targets.forEach((n) => {
      const span = document.createElement("span");
      span.innerHTML = Util.formatTextBlock(n.nodeValue);
      n.replaceWith(...span.childNodes);
    });
  },
};

/* =========================================================
   첫 화면: 노출 사철 책등 SVG 그리기
   ========================================================= */
function buildSpineSVG(widthPx, heightPx) {
  const { signatureCount, stitchCount, stitchInsetMM, stitchColor, paperColor, heightMM } = CONFIG.book;
  const svgns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgns, "svg");
  svg.setAttribute("viewBox", `0 0 ${widthPx} ${heightPx}`);
  svg.setAttribute("preserveAspectRatio", "none");

  const bg = document.createElementNS(svgns, "rect");
  bg.setAttribute("width", widthPx);
  bg.setAttribute("height", heightPx);
  bg.setAttribute("fill", paperColor);
  svg.appendChild(bg);

  // 노출 사철: 접장(signatureCount)의 세로 결이 책등 맨 위부터 맨
  // 아래까지(210mm 전체, heightPx 전체) 끊김 없이 이어진다 — 표지
  // 단면은 책등이 아니라 머리/밑 면(.book3d__face--top/--bottom)에서
  // 따로 그리므로 여기서는 전혀 안 그림(이전에 책등 위아래를 표지
  // 색 띠로 채웠던 건 표지 단면을 잘못된 면에 중복해서 그린 것이었음)
  const sigHeight = heightPx / signatureCount;
  const lineGap = Math.max(2, widthPx / 9);

  for (let s = 0; s < signatureCount; s++) {
    const y0 = s * sigHeight;
    const g = document.createElementNS(svgns, "g");

    // 접장 내부: 낱장 종이 단면을 암시하는 촘촘한 세로선
    for (let x = lineGap / 2; x < widthPx; x += lineGap) {
      const line = document.createElementNS(svgns, "line");
      line.setAttribute("x1", x);
      line.setAttribute("x2", x);
      line.setAttribute("y1", y0 + 1);
      line.setAttribute("y2", y0 + sigHeight - 1);
      line.setAttribute("stroke", "#d8d2bf");
      line.setAttribute("stroke-width", Math.max(0.5, widthPx * 0.01));
      g.appendChild(line);
    }

    // 접장 좌우 끝을 그라데이션처럼 어둡게 (볼록한 입체감)
    const shadeL = document.createElementNS(svgns, "rect");
    shadeL.setAttribute("x", 0);
    shadeL.setAttribute("y", y0);
    shadeL.setAttribute("width", widthPx * 0.12);
    shadeL.setAttribute("height", sigHeight);
    shadeL.setAttribute("fill", "rgba(60,50,30,0.14)");
    g.appendChild(shadeL);

    const shadeR = document.createElementNS(svgns, "rect");
    shadeR.setAttribute("x", widthPx * 0.88);
    shadeR.setAttribute("y", y0);
    shadeR.setAttribute("width", widthPx * 0.12);
    shadeR.setAttribute("height", sigHeight);
    shadeR.setAttribute("fill", "rgba(60,50,30,0.14)");
    g.appendChild(shadeR);

    svg.appendChild(g);
  }

  // 경계선: 접장끼리 사이 (signatureCount-1)곳
  const boundaryYs = [];
  for (let s = 1; s < signatureCount; s++) boundaryYs.push(s * sigHeight);
  boundaryYs.forEach((y) => {
    const tie = document.createElementNS(svgns, "rect");
    tie.setAttribute("x", 0);
    tie.setAttribute("y", y - heightPx * 0.004);
    tie.setAttribute("width", widthPx);
    tie.setAttribute("height", heightPx * 0.008);
    tie.setAttribute("fill", "rgba(40,35,20,0.18)");
    svg.appendChild(tie);
  });

  // 실 자리: 책등 전체 높이에 고르게 분포 — 맨 위/아래 실은 끝에서
  // stitchInsetMM(기본 10mm)만큼 안쪽, 나머지는 그 사이를 균등 분할해서
  // 8개 접장을 전부 가로지른다
  const insetPx = heightMM > 0 ? (stitchInsetMM / heightMM) * heightPx : sigHeight * 0.15;
  const stitchYs = [];
  if (stitchCount === 1) {
    stitchYs.push(heightPx / 2);
  } else {
    for (let i = 0; i < stitchCount; i++) {
      const t = i / (stitchCount - 1);
      stitchYs.push(insetPx + t * (heightPx - insetPx * 2));
    }
  }
  stitchYs.forEach((y) => {
    const knot = document.createElementNS(svgns, "g");
    const barW = widthPx * 0.5;
    const x0 = (widthPx - barW) / 2;
    for (const dx of [-1, 1]) {
      const stitch = document.createElementNS(svgns, "line");
      stitch.setAttribute("x1", x0 + barW / 2);
      stitch.setAttribute("y1", y);
      stitch.setAttribute("x2", x0 + barW / 2 + (dx * barW) / 2);
      stitch.setAttribute("y2", y + (dx === -1 ? -1 : 1) * heightPx * 0.01);
      stitch.setAttribute("stroke", stitchColor);
      stitch.setAttribute("stroke-width", Math.max(1, widthPx * 0.06));
      stitch.setAttribute("stroke-linecap", "round");
      knot.appendChild(stitch);
    }
    svg.appendChild(knot);
  });

  return svg;
}

/* =========================================================
   첫 화면: 3D 책 — 회전 / 드래그 / 더블클릭 펼치기
   ========================================================= */
function initHomeBook() {
  const book = document.getElementById("book3d");
  if (!book) return; // 다른 화면에서는 실행하지 않음

  // 회전·스냅 시간은 CONFIG.rotation 의 숫자를 그대로 css 변수에 옮겨 적는다
  // — css 쪽에 같은 값을 따로 또 적어 둘 필요가 없게
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--book-rotate-duration", `${CONFIG.rotation.fullTurnMs}ms`);
  rootStyle.setProperty("--book-snap-duration", `${CONFIG.rotation.snapMs}ms`);
  rootStyle.setProperty("--book-open-snap-duration", `${CONFIG.rotation.openSnapMs}ms`);
  rootStyle.setProperty("--book-open-duration", `${CONFIG.rotation.openMs}ms`);

  const spineFace = book.querySelector(".book3d__face--spine");
  if (spineFace) {
    // 책등 svg는 실제 렌더 크기를 알아야 하므로 레이아웃 이후 생성
    requestAnimationFrame(() => {
      const rect = spineFace.getBoundingClientRect();
      const svg = buildSpineSVG(Math.max(1, rect.width), Math.max(1, rect.height));
      spineFace.innerHTML = "";
      spineFace.appendChild(svg);
    });
  }

  let angle = CONFIG.rotation.restAngle;
  book.style.setProperty("--book-angle", `${angle}deg`);

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartAngle = angle;
  let pendingClickTimer = null;

  function setAngle(a, { animate = false, snap = false, openSnap = false } = {}) {
    angle = a;
    book.classList.toggle("is-animating", animate);
    book.classList.toggle("is-snapping", snap);
    book.classList.toggle("is-open-snapping", openSnap);
    book.style.setProperty("--book-angle", `${angle}deg`);
  }

  function nearestRestAngle(a) {
    // 4면(앞/책등/뒤/책배) 모두 같은 3/4 각도로 쉬도록, 90도 간격 + restAngle 오프셋에 스냅
    const base = CONFIG.rotation.restAngle;
    const step = Math.round((a - base) / 90) * 90;
    return base + step;
  }

  function spinFullTurn() {
    if (Util.prefersReducedMotion()) {
      // 회전 대신 다음 면을 바로 보여줌 (전환 없이 즉시 전환)
      setAngle(angle + 90, { animate: false });
      return;
    }
    const startAngle = angle;
    const target = angle + 360; // 앞표지 → 책등 → 뒷표지 → 책배 → 앞표지 순으로 한 바퀴
    setAngle(target, { animate: true });
    book.addEventListener(
      "transitionend",
      () => {
        // target 은 startAngle 과 시각적으로 같은 위치(-360도)이므로,
        // 각도가 계속 누적되지 않도록 전환 없이 원래 값으로 되돌림
        setAngle(startAngle, { animate: false });
      },
      { once: true }
    );
  }

  function openBook() {
    const openSequence = () => {
      window.location.href = "pages/read.html";
    };
    if (Util.prefersReducedMotion()) {
      openSequence();
      return;
    }
    // 정면으로 짧게 스냅한 뒤 펼쳐지는 느낌으로 페이드 + 축소
    // (한 바퀴 회전과 같은 느린 속도를 쓰면 짧은 각도 차 때문에 굼떠 보여
    // 드래그 스냅(snapMs)과는 별도로 빠르게 고정된 openSnapMs 를 씀)
    setAngle(0, { animate: false, openSnap: true });
    book.addEventListener(
      "transitionend",
      () => {
        book.classList.add("is-opening");
        setTimeout(openSequence, CONFIG.rotation.openMs);
      },
      { once: true }
    );
  }

  function onPointerDown(e) {
    if (pendingClickTimer) return; // 더블클릭 판정 중엔 드래그 시작 안 함(의도치 않은 꼬임 방지)
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartAngle = angle;
    book.classList.add("is-dragging");
    book.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > CONFIG.dragThresholdPx) dragMoved = true;
    setAngle(dragStartAngle + dx * CONFIG.rotation.dragDegPerPx, { animate: false, snap: false });
  }

  function onPointerUp() {
    if (!isDragging) return;
    isDragging = false;
    book.classList.remove("is-dragging");
    if (dragMoved) {
      setAngle(nearestRestAngle(angle), { animate: false, snap: !Util.prefersReducedMotion() });
    }
  }

  function onClick() {
    if (dragMoved) {
      dragMoved = false;
      return; // 드래그 끝의 클릭은 무시
    }
    if (pendingClickTimer) {
      clearTimeout(pendingClickTimer);
      pendingClickTimer = null;
      openBook();
    } else {
      pendingClickTimer = setTimeout(() => {
        pendingClickTimer = null;
        spinFullTurn();
      }, CONFIG.doubleClickMs);
    }
  }

  function onKeydown(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      openBook();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setAngle(angle - 15, { animate: false, snap: true });
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setAngle(angle + 15, { animate: false, snap: true });
    }
  }

  book.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  book.addEventListener("click", onClick);
  book.addEventListener("keydown", onKeydown);

  // 처음 방문했을 때만 보이는 안내문
  const hint = document.getElementById("homeHint");
  if (hint) {
    const seen = Util.storageGet("daesin:home-hint-seen", false);
    if (!seen) {
      setTimeout(() => hint.classList.add("is-visible"), CONFIG.hintDelayMs);
      setTimeout(() => hint.classList.remove("is-visible"), CONFIG.hintDelayMs + CONFIG.hintVisibleMs);
      Util.storageSet("daesin:home-hint-seen", true);
    } else {
      hint.remove();
    }
  }
}

/* =========================================================
   읽기 화면
   책 쪽은 pdf.js 가 book-web.pdf(인쇄용 PDF를 TrimBox로만 잘라낸 웹용
   버전, scripts/make_web_pdf.py 로 만듦)를 캔버스에 그대로 그린다 —
   원본 서체·조판 그대로이며, 절대 HTML로 다시 짜지 않는다. 그 위에
   pdf.js 의 투명 텍스트 레이어를 얹어 선택·검색만 가능하게 한다.
   펼침면은 PDF의 59쪽과 1:1 대응(spreads[i] <-> PDF i+1쪽)이고,
   정보 칸·목차·진행 막대는 book.json 메타데이터로 따로 그린다.
   ========================================================= */

class ReadScreen {
  constructor(book, pdfjsLib, PageFlipCtor) {
    this.book = book;
    this.pdfjsLib = pdfjsLib;
    this.PageFlipCtor = PageFlipCtor;
    this.pdfDoc = null;
    this.pageFlip = null;

    this.el = {
      read: document.getElementById("read"),
      spreadCol: document.getElementById("readSpreadCol"),
      spread: document.getElementById("readSpread"),
      spreadPan: document.getElementById("readSpreadPan"),
      pfBook: document.getElementById("readSpreadBook"),
      pdfError: document.getElementById("pdfError"),
      info: document.getElementById("readInfo"),
      infoBody: document.getElementById("readInfoBody"),
      tocToggle: document.getElementById("tocToggle"),
      infoPageNum: document.getElementById("infoPageNum"),
      infoChapterTitle: document.getElementById("infoChapterTitle"),
      infoChapterLead: document.getElementById("infoChapterLead"),
      infoToc: document.getElementById("infoToc"),
      progressTrack: document.getElementById("progressTrack"),
      progressFill: document.getElementById("progressFill"),
      progressDot: document.getElementById("progressDot"),
      backLink: document.getElementById("backLink"),
      pageCountLabel: document.getElementById("pageCountLabel"),
      chapterRemaining: document.getElementById("chapterRemaining"),
      zoomIn: document.getElementById("zoomIn"),
      zoomOut: document.getElementById("zoomOut"),
      zoomLabel: document.getElementById("zoomLabel"),
      btnFullscreen: document.getElementById("btnFullscreen"),
      btnFullscreenExit: document.getElementById("btnFullscreenExit"),
      btnBookmark: document.getElementById("btnBookmark"),
    };

    this.spreads = this.buildSpreads(); // PDF 쪽 수만큼의 펼침면 — 진행 막대·TOC·정보 칸 계산용
    // PDF 쪽 중 "단면"(표지 등, 펼침면 폭의 절반)인 쪽 번호 — 앞/뒤표지가 항상
    // PDF 1쪽·마지막 쪽이라고 가정하지 않고 meta.spreads의 kind로 직접 판정
    this._singlePdfPages = new Set(
      this.book.meta.spreads.filter((e) => e.kind === "single").map((e) => e.pdfPage)
    );
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.isFullscreen = false;
    this.previousDisplayPage = null;
    this.pendingPrevious = null;
    this._lastDisplayPage = 1;
    this.bookmarks = Util.storageGet("daesin:bookmarks", []);
    this._baseW = 400;
    this._baseH = 1100;
    this._pdfPageCache = new Map();
    this._spreadCache = new Map(); // pdf 쪽(펼침면/표지) 1장을 두 반쪽이 나눠 쓰는 캐시

    this.buildTocList();
  }

  async init() {
    try {
      const task = this.pdfjsLib.getDocument(CONFIG.pageTurn.pdfPath);
      this.pdfDoc = await task.promise;
    } catch (e) {
      console.error("[읽기] 웹용 PDF를 불러오지 못했습니다:", e);
      this.el.pdfError.hidden = false;
      return;
    }

    this.buildPageElements();
    this.layout();

    const startBook = this.resolveStartBookPage();
    const startIndex = this.leftAnchorIndex(startBook);

    // StPageFlip의 "stretch" 모드는 컨테이너 크기와 무관하게 width/height
    // 설정값의 비율(낱쪽 기준)을 그대로 지켜서 늘린다(라이브러리 자체 로직 —
    // calculateBoundsRect()가 항상 이 비율로 높이를 다시 계산함). 그래서 이
    // 숫자를 book.json의 실제 판형과 다르게 두면, .read-spread__pan을 아무리
    // 올바른 비율로 그려도 그 안의 책만 옛 비율로 눌려 보인다 — 반드시 실제
    // 낱쪽 비율(widthMM:heightMM)에서 계산해야 함(절대 크기는 라이브러리가
    // 컨테이너에 맞춰 다시 늘리므로 중요하지 않고, 비율만 맞으면 됨)
    const { widthMM: pageWidthMM, heightMM: pageHeightMM } = this.book.meta.format;
    const PAGE_UNIT_PX = 5; // 1mm 당 내부 기준 px(실제 화면 크기와 무관, 비율만 의미 있음)
    const pageUnitW = pageWidthMM * PAGE_UNIT_PX;
    const pageUnitH = pageHeightMM * PAGE_UNIT_PX;

    this.pageFlip = new this.PageFlipCtor(this.el.pfBook, {
      width: pageUnitW,
      height: pageUnitH,
      size: "stretch",
      minWidth: pageUnitW * 0.25,
      maxWidth: pageUnitW * 5,
      minHeight: pageUnitH * 0.25,
      maxHeight: pageUnitH * 5,
      showCover: true,
      usePortrait: false,
      autoSize: true,
      drawShadow: true,
      maxShadowOpacity: 1,
      flippingTime: CONFIG.pageTurn.finishMs,
      useMouseEvents: false, // 모서리 들림·클릭 머무는 연출은 직접 다루고, 나머지(접힘 모양·그림자·완료 판정)는 라이브러리 기본 동작에 맡긴다
      startPage: startIndex,
    });
    this.pageFlip.on("flip", (e) => this.handleFlip(e.data));

    this.pageFlip.loadFromHTML(this.pageEls.map((p) => p.wrap));
    await this.renderAround(startIndex);
    this.handleFlip(startIndex);

    this.bindEvents();
    this.bindBookPointerEvents();

    window.addEventListener("resize", () => {
      this.layout();
      if (this.pageFlip) this.renderAround(this.pageFlip.getCurrentPageIndex());
    });
    window.addEventListener("hashchange", () => {
      const hash = location.hash.match(/#read\/(\d+)/);
      if (hash) this.gotoBookPage(Number(hash[1]), { trackReturn: false, instant: true });
    });
  }

  resolveStartBookPage() {
    const pageCount = this.book.meta.pageCount;
    const hash = location.hash.match(/#read\/(\d+)/);
    if (hash) return Math.min(pageCount, Math.max(1, Number(hash[1])));
    const last = Util.storageGet("daesin:last-read", null);
    if (last) return Math.min(pageCount, Math.max(1, last));
    return 1;
  }

  /* ---- 59장의 펼침면 구성 (PDF 구조와 1:1, StPageFlip의 showCover 짝짓기와도 1:1) ---- */
  /* data/book.json 의 meta.spreads(판형 자동 감지 결과)로 펼침면을 구성한다
     — 쪽 수나 어느 쪽이 단면/펼침면인지 바뀌어도 이 코드는 그대로 둬도 됨 */
  buildSpreads() {
    const pageCount = this.book.meta.pageCount;
    return this.book.meta.spreads.map((entry) => {
      if (entry.kind === "single") {
        const bp = entry.bookPages[0];
        // StPageFlip의 showCover 짝짓기와 똑같이: 맨 마지막 쪽만 왼쪽에
        // 혼자, 그 밖의 단면(보통 맨 앞표지)은 오른쪽에 혼자 놓인다
        return bp === pageCount ? { left: bp, right: null } : { left: null, right: bp };
      }
      return { left: entry.bookPages[0], right: entry.bookPages[1] };
    });
  }

  findChapter(bookPage) {
    return this.book.chapters.find((c) => bookPage >= c.startPage && bookPage <= c.endPage);
  }

  buildTocList() {
    this.el.infoToc.innerHTML = "";
    this.book.chapters.forEach((chapter) => {
      const li = document.createElement("li");
      li.textContent = chapter.title;
      li.dataset.startPage = chapter.startPage;
      li.addEventListener("click", () => this.gotoBookPage(chapter.startPage));
      this.el.infoToc.appendChild(li);
    });
  }

  /* ---- 낱쪽 DOM(캔버스+텍스트 레이어)을 쪽 수만큼 만든다. 실제 그림은
     renderBookPage() 가 필요할 때(보이거나 곧 보일 쪽만) 그린다 ---- */
  buildPageElements() {
    this.pageEls = [];
    const darkPages = this.book.meta.darkPages || [];
    for (let bp = 1; bp <= this.book.meta.pageCount; bp++) {
      const wrap = document.createElement("div");
      wrap.className = "pf-page";
      const canvas = document.createElement("canvas");
      canvas.className = "pf-page__canvas";
      const textWrap = document.createElement("div");
      textWrap.className = "pf-page__text-wrap";
      const border = document.createElement("div");
      border.className = "pf-page__border";
      wrap.appendChild(canvas);
      wrap.appendChild(textWrap);
      wrap.appendChild(border);
      const info = this.pdfInfoForBookPage(bp);
      // 펼침면 왼쪽 쪽만 제본선 쪽(오른쪽) 면을 생략해서, 그 자리의 선이
      // 오른쪽 쪽의 왼쪽 면 하나로만 그려지고 2px로 겹치지 않게 한다(css 참고)
      if (info.half === "left") border.classList.add("--left-of-spread");
      // 이 쪽은 책 쪽 번호로 한 번만(고정) 분류해 둔다 — 넘기는 도중에도
      // 안 바뀌고, 이 쪽이 자리를 바꿔 다시 보일 때도 그대로 유지된다
      if (darkPages.includes(bp)) border.classList.add("--dark");
      this.pageEls.push({ bookPage: bp, wrap, canvas, textWrap, border, renderedAtWidth: null, renderId: 0, ...info });
    }
  }

  /* 책 쪽 번호 -> StPageFlip에 넘길 "펼침면 왼쪽 쪽" 기준 0-based 색인.
     라이브러리는 표지 하나만 있는 혼자 쪽(앞표지) 때문에 짝이 한 칸씩
     밀려 있어, 펼침면의 오른쪽 쪽 번호를 그대로 bookPage-1 로 넘기면
     "왼쪽 쪽이 아닌 색인"이 되어 라이브러리가 다음 펼침면으로 한 칸
     넘겨버린다(예: 55쪽을 요청했는데 56쪽이 뜸). 항상 그 쪽이 속한
     펼침면의 왼쪽 쪽 번호로 먼저 바꾼 뒤 색인을 계산해야 한다 */
  leftAnchorIndex(bookPage) {
    const info = this.pdfInfoForBookPage(bookPage);
    const anchorBook = info && info.half === "right" ? bookPage - 1 : bookPage;
    return anchorBook - 1;
  }

  /* 책 쪽 번호 -> {pdfPageNum, half} — data/book.json 의 meta.spreads 에서
     한 번만 만들어 두는 표(단면 쪽은 half:null, 펼침면의 왼쪽/오른쪽 반쪽은
     각각 half:"left"/"right") */
  pdfInfoForBookPage(bp) {
    if (!this._pdfPageLookup) {
      this._pdfPageLookup = {};
      for (const entry of this.book.meta.spreads) {
        if (entry.kind === "single") {
          this._pdfPageLookup[entry.bookPages[0]] = { pdfPageNum: entry.pdfPage, half: null };
        } else {
          const [left, right] = entry.bookPages;
          this._pdfPageLookup[left] = { pdfPageNum: entry.pdfPage, half: "left" };
          this._pdfPageLookup[right] = { pdfPageNum: entry.pdfPage, half: "right" };
        }
      }
    }
    return this._pdfPageLookup[bp];
  }

  /* ---- 펼침면 바깥 틀 크기 계산: 세로 공간을 거의 꽉 채우고 책 실제 판형
     (widthMM*2 : heightMM)으로 폭을 정한다. 실제 StPageFlip 쪽 크기는 이
     틀(.read-spread__pan)의 크기에서 그대로 나온다 ---- */
  layout() {
    this.el.read.classList.remove("is-stacked");
    // .read 자체의 clientHeight 를 쓰면 .read 의 padding(위/아래)까지 포함돼
    // 실제 펼침면이 들어갈 수 있는 공간보다 커지고, 그 차이만큼 .read-spread-col
    // 의 overflow:hidden 에 위아래가 조용히 잘려나간다(테두리를 넣고서야 드러남) —
    // 펼침면이 실제로 놓이는 .read-spread-col 자신의 높이를 기준으로 삼는다
    const availableHeight = this.el.spreadCol.clientHeight;
    const totalWidth = this.el.read.clientWidth;
    const { widthMM, heightMM } = this.book.meta.format;
    const pageRatio = (widthMM * 2) / heightMM; // 펼침면(두 쪽) 가로 : 세로

    const spreadHeight = Math.max(200, availableHeight * 0.96);
    let spreadWidth = spreadHeight * pageRatio;

    const gap = 40;
    const infoMin = 260;
    const needed = spreadWidth + gap + infoMin;

    let finalHeight = spreadHeight;
    if (needed > totalWidth || window.innerWidth <= 760) {
      this.el.read.classList.add("is-stacked");
      spreadWidth = Math.min(totalWidth - 24, spreadHeight * pageRatio);
      finalHeight = spreadWidth / pageRatio;
    } else {
      const infoWidth = Math.min(420, Math.max(260, totalWidth - spreadWidth - gap));
      this.el.info.style.width = `${infoWidth}px`;
    }
    this.el.spread.style.width = `${spreadWidth}px`;
    this.el.spread.style.height = `${finalHeight}px`;
    this._baseW = spreadWidth;
    this._baseH = finalHeight;
    this.applyZoomSize();
  }

  applyZoomSize() {
    this.el.spreadPan.style.width = `${this._baseW * this.zoom}px`;
    this.el.spreadPan.style.height = `${this._baseH * this.zoom}px`;
    this.applyPan();
    if (this.pageFlip) this.pageFlip.update();
  }

  applyPan() {
    this.el.spreadPan.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px)`;
  }

  /* ---- pdf.js: pdf 쪽 하나(표지 또는 스프레드)를 오프스크린 캔버스+텍스트
     레이어 소스로 한 번만 그려 캐시한다. 스프레드는 왼쪽/오른쪽 반쪽이 이
     캐시 하나를 나눠 쓴다(같은 쪽을 두 번 그리지 않도록) ---- */
  async getPdfPage(pdfPageNum) {
    if (!this._pdfPageCache.has(pdfPageNum)) {
      this._pdfPageCache.set(pdfPageNum, this.pdfDoc.getPage(pdfPageNum));
    }
    return this._pdfPageCache.get(pdfPageNum);
  }

  async renderSpreadSource(pdfPageNum, singleWidthCss) {
    const cached = this._spreadCache.get(pdfPageNum);
    if (cached && cached.atWidth === singleWidthCss) return cached;

    const page = await this.getPdfPage(pdfPageNum);
    const isCover = this._singlePdfPages.has(pdfPageNum);
    const dpr = window.devicePixelRatio || 1;
    const baseViewport = page.getViewport({ scale: 1 });
    const targetCssWidth = isCover ? singleWidthCss : singleWidthCss * 2;
    const cssScale = targetCssWidth / baseViewport.width;
    const viewport = page.getViewport({ scale: cssScale * dpr });

    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext("2d");
    try {
      await page.render({ canvasContext: ctx, viewport }).promise;
    } catch (e) {
      console.error(`[읽기] PDF ${pdfPageNum}쪽 렌더 실패:`, e);
      throw e;
    }

    // 선택/검색용 투명 텍스트 레이어 소스 — CSS 배율(디바이스 배율 제외)로 한 번 만들어 두고,
    // 왼쪽/오른쪽 반쪽은 이걸 복제해 위치만 다르게 쓴다
    const textLayerSource = document.createElement("div");
    textLayerSource.className = "textLayer";
    textLayerSource.style.width = `${targetCssWidth}px`;
    textLayerSource.style.height = `${viewport.height / dpr}px`;
    try {
      const textContent = await page.getTextContent();
      this.pdfjsLib.renderTextLayer({
        textContentSource: textContent,
        container: textLayerSource,
        viewport: page.getViewport({ scale: cssScale }),
      });
    } catch (e) {
      console.error(`[읽기] PDF ${pdfPageNum}쪽 텍스트 레이어 생성 실패:`, e);
    }

    const result = { canvas, textLayerSource, atWidth: singleWidthCss, isCover };
    this._spreadCache.set(pdfPageNum, result);
    return result;
  }

  /* ---- 낱쪽 하나(bookPage)를 현재 StPageFlip 쪽 크기에 맞게 그린다 ---- */
  async renderBookPage(bookPage) {
    if (!this.pdfDoc || !this.pageFlip) return;
    const entry = this.pageEls[bookPage - 1];
    const rect = this.pageFlip.getBoundsRect();
    const pageWidthCss = rect.pageWidth;
    const pageHeightCss = rect.height;
    if (entry.renderedAtWidth === pageWidthCss) return;

    const renderId = ++entry.renderId;
    let source;
    try {
      source = await this.renderSpreadSource(entry.pdfPageNum, pageWidthCss);
    } catch (e) {
      return;
    }
    if (renderId !== entry.renderId) return; // 그 사이 다른 크기로 다시 요청됨

    const dpr = window.devicePixelRatio || 1;
    const canvas = entry.canvas;
    canvas.width = Math.max(1, Math.floor(pageWidthCss * dpr));
    canvas.height = Math.max(1, Math.floor(pageHeightCss * dpr));
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!entry.half) {
      ctx.drawImage(source.canvas, 0, 0, canvas.width, canvas.height);
    } else {
      const sx = entry.half === "left" ? 0 : source.canvas.width / 2;
      ctx.drawImage(
        source.canvas,
        sx,
        0,
        source.canvas.width / 2,
        source.canvas.height,
        0,
        0,
        canvas.width,
        canvas.height
      );
    }

    entry.textWrap.innerHTML = "";
    entry.textWrap.style.width = `${pageWidthCss}px`;
    entry.textWrap.style.height = `${pageHeightCss}px`;
    const inner = source.textLayerSource.cloneNode(true);
    inner.style.position = "absolute";
    inner.style.top = "0";
    inner.style.left = entry.half === "right" ? `-${pageWidthCss}px` : "0";
    entry.textWrap.appendChild(inner);

    entry.renderedAtWidth = pageWidthCss;
  }

  /* ---- 지금 펼침면(최대 2쪽) + 앞뒤 펼침면을 미리 그려, 다음/이전으로
     넘겼을 때 바로 보이게 한다 ---- */
  async renderAround(pageIndex0) {
    if (!this.pageFlip) return;
    const leftBook = pageIndex0 + 1;
    const isCoverAlone = leftBook === 1 || leftBook === this.book.meta.pageCount;
    const rightBook = isCoverAlone ? null : leftBook + 1;
    const current = [leftBook, rightBook].filter(Boolean);
    await Promise.all(current.map((bp) => this.renderBookPage(bp)));

    const spreadIdx = this.pageFlip.getPageCollection().getSpreadIndexByPage(pageIndex0);
    if (spreadIdx === null) return;
    [spreadIdx - 1, spreadIdx + 1]
      .filter((si) => si >= 0 && si < this.spreads.length)
      .forEach((si) => {
        const s = this.spreads[si];
        [s.left, s.right].filter(Boolean).forEach((bp) => this.renderBookPage(bp));
      });
  }

  /* ---- 쪽이 바뀔 때마다(클릭/드래그/키보드/진행막대/목차 전부 여기로 모인다) ---- */
  handleFlip(pageIndex0) {
    // pageFlip.update()(확대·크기 변경마다 호출)는 쪽이 그대로여도 'flip' 을
    // 다시 쏜다 — 실제로 쪽이 바뀐 경우에만 확대를 리셋해야, 확대 도중
    // 레이아웃이 갱신될 때마다 확대가 바로 풀리는 되먹임을 막을 수 있다
    const pageChanged = this._lastPageIndex0 !== pageIndex0;
    this._lastPageIndex0 = pageIndex0;

    const leftBook = pageIndex0 + 1;
    const isCoverAlone = leftBook === 1 || leftBook === this.book.meta.pageCount;
    const rightBook = isCoverAlone ? null : leftBook + 1;
    const displayPage = rightBook || leftBook;

    if (pageChanged) {
      this.previousDisplayPage = this.pendingPrevious;
      this.pendingPrevious = null;
    }

    this.renderInfoAndProgress(leftBook, rightBook, displayPage);
    this._lastDisplayPage = displayPage;

    if (pageChanged && this.zoom !== 1) this.setZoom(1);
    else if (pageChanged) this.renderAround(pageIndex0);
  }

  /* ---- 메타데이터(정보 칸·목차·진행 막대·쪽번호) 갱신. 두 장에 걸친
     펼침면이면 오른쪽 쪽의 장을 기준으로 삼는다 ---- */
  renderInfoAndProgress(leftBook, rightBook, displayPage) {
    const chapter = this.findChapter(displayPage);
    const label = rightBook ? `${leftBook}—${rightBook}` : `${displayPage}`;
    this.el.infoPageNum.textContent = label;

    if (chapter) {
      this.el.infoChapterTitle.textContent = chapter.title;
      let lead = "";
      for (let bp = chapter.startPage; bp <= chapter.endPage && !lead; bp++) {
        const p = this.book.pages[String(bp)];
        if (p && p.paragraphs && p.paragraphs[0]) lead = p.paragraphs[0];
      }
      this.el.infoChapterLead.innerHTML = Util.formatTextBlock(lead);
    } else {
      this.el.infoChapterTitle.textContent = "";
      this.el.infoChapterLead.innerHTML = "";
    }

    Array.from(this.el.infoToc.children).forEach((li) => {
      li.classList.toggle("is-current", chapter && Number(li.dataset.startPage) === chapter.startPage);
    });

    const spreadIdx = this.pageFlip.getPageCollection().getCurrentSpreadIndex();
    const ratio = (spreadIdx + 1) / this.spreads.length;
    this.el.progressFill.style.width = `${ratio * 100}%`;
    this.el.progressDot.style.left = `${ratio * 100}%`;
    this.el.progressTrack.setAttribute("aria-valuemax", this.spreads.length);
    this.el.progressTrack.setAttribute("aria-valuenow", spreadIdx + 1);
    this.el.pageCountLabel.textContent = `${displayPage} / ${this.book.meta.pageCount}`;

    if (chapter) {
      const remaining = Math.max(0, chapter.endPage - displayPage);
      this.el.chapterRemaining.textContent = remaining > 0 ? `이 장에서 ${remaining}쪽 남음` : "";
    } else {
      this.el.chapterRemaining.textContent = "";
    }

    if (this.previousDisplayPage !== null) {
      this.el.backLink.textContent = `${this.previousDisplayPage}쪽으로 돌아가기`;
      this.el.backLink.hidden = false;
    } else {
      this.el.backLink.hidden = true;
    }

    this.el.btnBookmark.setAttribute("aria-pressed", this.bookmarks.includes(displayPage) ? "true" : "false");
    this.updateHash(displayPage);
    Util.storageSet("daesin:last-read", displayPage);
  }

  updateHash(bookPage) {
    history.replaceState(null, "", `#read/${bookPage}`);
  }

  /* ---- 목차·책갈피·돌아가기 링크·URL 해시처럼 "멀리 뛰는" 이동.
     멀리 뛸 때는(펼침면 기준 2장 이상) 되돌아가기 링크를 남긴다 ---- */
  gotoBookPage(bookPage, { trackReturn = true, instant = false } = {}) {
    if (!this.pageFlip) return;
    const clampedBook = Math.min(this.book.meta.pageCount, Math.max(1, bookPage));
    const idx = this.leftAnchorIndex(clampedBook);
    if (idx === this.pageFlip.getCurrentPageIndex()) return;

    const curSpread = this.pageFlip.getPageCollection().getCurrentSpreadIndex();
    const targetSpread = this.pageFlip.getPageCollection().getSpreadIndexByPage(idx);
    const isFar = trackReturn && targetSpread !== null && Math.abs(targetSpread - curSpread) > 1;
    this.pendingPrevious = isFar ? this._lastDisplayPage : null;

    if (instant || Util.prefersReducedMotion()) {
      this.pageFlip.turnToPage(idx);
    } else {
      this.pageFlip.getSettings().flippingTime = CONFIG.pageTurn.quickMs;
      this.pageFlip.flip(idx, "top");
    }
  }

  /* this._lastDisplayPage는 'flip' 이벤트가 쏠 때만 갱신되는데, 책을 연
     직후처럼 라이브러리 내부 상태가 아직 자리잡는 중이면 그 이벤트가 살짝
     늦게 올 수 있다 — 지금 실제로 펼쳐진 쪽을 바로 계산해 그 시차 동안의
     오래된 값을 쓰지 않게 한다 */
  currentDisplayPage() {
    if (!this.pageFlip) return this._lastDisplayPage;
    const leftBook = this.pageFlip.getCurrentPageIndex() + 1;
    const isCoverAlone = leftBook === 1 || leftBook === this.book.meta.pageCount;
    return isCoverAlone ? leftBook : leftBook + 1;
  }

  toggleBookmark() {
    const displayPage = this.currentDisplayPage();
    const i = this.bookmarks.indexOf(displayPage);
    if (i >= 0) this.bookmarks.splice(i, 1);
    else this.bookmarks.push(displayPage);
    Util.storageSet("daesin:bookmarks", this.bookmarks);
    this.el.btnBookmark.setAttribute("aria-pressed", i < 0 ? "true" : "false");
  }

  /* ---- 크게 보기 ---- */
  toggleFullscreen(force) {
    this.isFullscreen = force !== undefined ? force : !this.isFullscreen;
    this.el.read.classList.toggle("is-fullscreen", this.isFullscreen);
    this.el.btnFullscreenExit.hidden = !this.isFullscreen;
    requestAnimationFrame(() => {
      this.layout();
      if (this.pageFlip) this.renderAround(this.pageFlip.getCurrentPageIndex());
    });
  }

  /* ---- 확대: 틀(.read-spread__pan) 자체를 키워서 StPageFlip 이 그 크기로
     다시 계산하게 하고, 보이는 쪽을 그 크기로 다시 그린다(선명함 유지) ---- */
  setZoom(z) {
    this.zoom = Math.min(3, Math.max(1, z));
    if (this.zoom === 1) this.pan = { x: 0, y: 0 };
    this.applyZoomSize();
    this.el.spread.classList.toggle("is-zoomed", this.zoom > 1);
    this.el.zoomLabel.textContent = `${Math.round(this.zoom * 100)}%`;
    if (this.pageFlip) this.renderAround(this.pageFlip.getCurrentPageIndex());
  }

  bindEvents() {
    document.addEventListener("keydown", (e) => {
      if (!this.pageFlip) return;
      if (e.key === "ArrowRight") {
        this.pageFlip.getSettings().flippingTime = CONFIG.pageTurn.quickMs;
        this.pageFlip.flipNext("top");
      } else if (e.key === "ArrowLeft") {
        this.pageFlip.getSettings().flippingTime = CONFIG.pageTurn.quickMs;
        this.pageFlip.flipPrev("top");
      } else if (e.key === "Escape" && this.isFullscreen) this.toggleFullscreen(false);
      else if ((e.key === "f" || e.key === "F") && !e.metaKey && !e.ctrlKey) this.toggleFullscreen();
    });

    this.el.btnFullscreen.addEventListener("click", () => this.toggleFullscreen());
    this.el.btnFullscreenExit.addEventListener("click", () => this.toggleFullscreen(false));

    this.el.zoomIn.addEventListener("click", () => this.setZoom(this.zoom + 0.25));
    this.el.zoomOut.addEventListener("click", () => this.setZoom(this.zoom - 0.25));
    this.el.spread.addEventListener("dblclick", () => this.setZoom(this.zoom > 1 ? 1 : 2));

    this.el.spreadCol.addEventListener(
      "wheel",
      (e) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        this.setZoom(this.zoom - e.deltaY * 0.01);
      },
      { passive: false }
    );

    // 확대 상태에서 끌어서 이동
    let panStart = null;
    this.el.spreadPan.addEventListener("pointerdown", (e) => {
      if (this.zoom <= 1) return;
      panStart = { x: e.clientX, y: e.clientY, panX: this.pan.x, panY: this.pan.y };
      this.el.spread.classList.add("is-panning");
      this.el.spreadPan.setPointerCapture?.(e.pointerId);
    });
    window.addEventListener("pointermove", (e) => {
      if (!panStart) return;
      this.pan.x = panStart.panX + (e.clientX - panStart.x);
      this.pan.y = panStart.panY + (e.clientY - panStart.y);
      this.applyPan();
    });
    window.addEventListener("pointerup", () => {
      panStart = null;
      this.el.spread.classList.remove("is-panning");
    });

    this.el.btnBookmark.addEventListener("click", () => this.toggleBookmark());

    this.el.backLink.addEventListener("click", (e) => {
      e.preventDefault();
      if (this.previousDisplayPage !== null) this.gotoBookPage(this.previousDisplayPage, { trackReturn: false });
    });

    // 모바일 목차 접었다 펼치기
    this.el.tocToggle.addEventListener("click", () => {
      const open = this.el.infoBody.classList.toggle("is-open");
      this.el.tocToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    // 진행 막대 드래그 — 빠르게(애니메이션 없이) 이동
    let trackDragging = false;
    const seekFromEvent = (e) => {
      const rect = this.el.progressTrack.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const idx = Math.round(ratio * (this.spreads.length - 1));
      const s = this.spreads[idx];
      this.gotoBookPage(s.left || s.right, { trackReturn: false, instant: true });
    };
    this.el.progressTrack.addEventListener("pointerdown", (e) => {
      trackDragging = true;
      seekFromEvent(e);
    });
    window.addEventListener("pointermove", (e) => {
      if (trackDragging) seekFromEvent(e);
    });
    window.addEventListener("pointerup", () => (trackDragging = false));
  }

  /* ---- 책 영역의 포인터 입력을 직접 다룬다:
     - 누르지 않고 올리기만 하면 모서리 호버 들림(라이브러리 기본 동작)
     - 누르고 움직이면(끌기) 커서를 그대로 따라가다가 놓으면 라이브러리가
       (dragFinishMs 동안) 마무리하거나 되돌린다 — 전부 라이브러리 기본 동작
     - 누르고 그대로 놓으면(클릭) CONFIG.pageTurn 값대로 "빠르게 들림 ->
       절반 들린 채로 천천히 더 움직임"을 직접 연출한 뒤, 마지막 구간만
       라이브러리 기본 동작(userStop)에 넘겨 마무리한다 ---- */
  bindBookPointerEvents() {
    const bookEl = this.el.pfBook;
    const toLocal = (e) => {
      const rect = this.pageFlip.getUI().getDistElement().getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    let down = false;
    let moved = false;
    let downPos = null;
    let pointerId = null;

    bookEl.addEventListener("pointerdown", (e) => {
      if (!this.pageFlip || this.zoom > 1) return;
      down = true;
      moved = false;
      downPos = toLocal(e);
      pointerId = e.pointerId;
      this.pageFlip.startUserTouch(downPos);
      bookEl.setPointerCapture?.(e.pointerId);
    });

    bookEl.addEventListener("pointermove", (e) => {
      if (!this.pageFlip || this.zoom > 1) return;
      const pos = toLocal(e);
      if (down) {
        if (!moved && Math.hypot(pos.x - downPos.x, pos.y - downPos.y) > 5) moved = true;
        if (moved) this.pageFlip.userMove(pos, false);
      } else {
        this.pageFlip.userMove(pos, false); // 모서리 호버 들림
      }
    });

    const finish = (e) => {
      if (!down || !this.pageFlip) return;
      down = false;
      const pos = toLocal(e);
      if (pointerId !== null) bookEl.releasePointerCapture?.(pointerId);
      if (moved) {
        this.pageFlip.getSettings().flippingTime = CONFIG.pageTurn.dragFinishMs;
        this.pageFlip.userStop(pos);
      } else {
        this.scriptedClickFlip(downPos);
      }
    };
    bookEl.addEventListener("pointerup", finish);
    bookEl.addEventListener("pointercancel", finish);
  }

  /* ---- 클릭으로 넘길 때의 2단계 연출: 빠르게 들림 -> 절반 들린 채로
     천천히 더 움직임(머묾) -> 라이브러리 기본 마무리 동작. prefers-reduced-motion
     이면 연출 없이 바로 넘긴다 ---- */
  scriptedClickFlip(startPos) {
    const cfg = CONFIG.pageTurn;
    const rect = this.pageFlip.getBoundsRect();
    const isNext = startPos.x > rect.left + rect.pageWidth;

    if (Util.prefersReducedMotion()) {
      this.pageFlip.getSettings().flippingTime = 0;
      if (isNext) this.pageFlip.flipNext("top");
      else this.pageFlip.flipPrev("top");
      return;
    }

    const farX = isNext ? rect.left + 10 : rect.left + rect.pageWidth * 2 - 10;
    const riseX = startPos.x + (farX - startPos.x) * cfg.riseProgress;
    const pauseX = startPos.x + (farX - startPos.x) * cfg.pauseProgress;
    const y = startPos.y;

    const tween = (fromX, toX, durationMs) =>
      new Promise((resolve) => {
        if (durationMs <= 0) {
          this.pageFlip.userMove({ x: toX, y }, false);
          resolve();
          return;
        }
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / durationMs);
          this.pageFlip.userMove({ x: fromX + (toX - fromX) * p, y }, false);
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      });

    (async () => {
      await tween(startPos.x, riseX, cfg.riseMs);
      await tween(riseX, pauseX, cfg.pauseMs);
      this.pageFlip.getSettings().flippingTime = cfg.finishMs;
      this.pageFlip.userStop({ x: pauseX, y });
    })();
  }
}

/* =========================================================
   사물 화면 — 46장을 한 줄로 이어 순서대로 넘겨 보는 아카이브
   ========================================================= */
/* =========================================================
   정보 화면: 판권면 — 글은 전부 data/book.json 의 colophon 에서 가져온다
   (HTML에 직접 안 적음 — build.py 가 IDML 최종 원고와 대조해 알려줌)
   ========================================================= */
function initInfoPage(book) {
  const root = document.getElementById("colophon");
  if (!root || !book || !book.colophon) return;
  const colophon = book.colophon;

  const introEl = document.getElementById("colophonIntro");
  colophon.paragraphs.forEach((text) => {
    const p = document.createElement("p");
    p.className = "colophon__para text-block";
    p.lang = "ko";
    // 문단 안의 "\n"은 디자인된 줄바꿈 위치 — <br class="text-block__hardbreak">
    // 로 넣어서, 지금 글 폭에서는 그 줄로 보이고(css/style.css 쪽 설명 참고)
    // 화면이 좁아지면(모바일) 그 <br>이 display:none 처리돼 사라지면서
    // 공백 하나만 남아 자연스럽게 다시 줄바꿈된다
    p.innerHTML = text
      .split("\n")
      .map((line) => Util.formatTextBlock(line))
      .join(' <br class="text-block__hardbreak">');
    introEl.appendChild(p);
  });

  const creditsEl = document.getElementById("colophonCredits");
  colophon.credits.forEach((c) => {
    const role = document.createElement("span");
    role.className = "colophon__role";
    role.textContent = c.role;
    const name = document.createElement("span");
    name.className = "colophon__name";
    name.textContent = c.name;
    creditsEl.appendChild(role);
    creditsEl.appendChild(name);
  });

  const copyEl = document.getElementById("colophonCopyright");
  colophon.copyright.forEach((text) => {
    const p = document.createElement("p");
    p.className = "colophon__copyright-line";
    p.innerHTML = Util.formatTextBlock(text);
    copyEl.appendChild(p);
  });

  const courseText = document.getElementById("infoCourseText");
  if (courseText && book.meta) {
    courseText.innerHTML = Util.formatTextBlock(`${book.meta.courseName}, ${book.meta.year}`);
  }
}

class ObjectsScreen {
  constructor(data) {
    this.objects = data.objects.slice().sort((a, b) => a.order - b.order);
    this.figures = [];
    this.objects.forEach((obj) => {
      obj.figures.forEach((fig) => this.figures.push({ ...fig, object: obj }));
    });

    this.el = {
      root: document.getElementById("objects"),
      stage: document.getElementById("objStage"),
      figure: document.getElementById("objFigure"),
      img: document.getElementById("objImg"),
      prev: document.getElementById("objPrev"),
      next: document.getElementById("objNext"),
      captionText: document.getElementById("objCaptionText"),
      more: document.getElementById("objMore"),
      original: document.getElementById("objOriginal"),
      detail: document.getElementById("objDetail"),
      description: document.getElementById("objDescription"),
      spec: document.getElementById("objSpec"),
    };

    this.index = 0;
    this.bindEvents();
    this.el.img.addEventListener("load", () => this.fitFrame());
    window.addEventListener("resize", () => this.fitFrame());
    this.restoreFromHash();
    this.render();
    window.addEventListener("hashchange", () => {
      this.restoreFromHash();
      this.render();
    });
  }

  /* 틀(.objects-figure) 크기를 지금 사진의 실제 비율대로 다시 계산한다.
     CSS의 max-width/max-height만으로는(틀 자체가 사진 비율을 모르는 일반
     div라) 두 캡이 서로 안 맞는 비율일 때 사진이 넘치거나 틀만 따로 남는
     문제가 있어, 자연 크기를 기준으로 가로/세로 캡 안에서 직접 계산해
     인라인 크기로 박아 넣는다 — 세로 사진은 세로로 긴 틀, 가로 사진은
     가로로 긴 틀이 되고, 사진은 절대 잘리지 않는다(object-fit: contain) */
  fitFrame() {
    const img = this.el.img;
    const figure = this.el.figure;
    const stage = this.el.stage;
    if (!img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const PADDING = 32; // .objects-figure 좌우/상하 padding(16px)*2
    const STAGE_MARGIN = 48; // .objects-edge 버튼과 안 겹치게 둘 여유
    const maxH = stage.clientHeight * 0.75;
    const maxW = Math.min(stage.clientWidth - STAGE_MARGIN, 640);
    let w = maxW;
    let h = (w - PADDING) / ratio + PADDING;
    if (h > maxH) {
      h = maxH;
      w = (h - PADDING) * ratio + PADDING;
    }
    figure.style.width = `${Math.round(w)}px`;
    figure.style.height = `${Math.round(h)}px`;
  }

  restoreFromHash() {
    const m = location.hash.match(/#objects\/(\d+)/);
    if (m) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < this.figures.length) this.index = i;
    } else if (location.hash.startsWith("#fig-")) {
      const figId = location.hash.slice(1);
      const i = this.figures.findIndex((f) => f.id === figId);
      if (i >= 0) this.index = i;
    }
  }

  render() {
    const fig = this.figures[this.index];
    const obj = fig.object;
    this.el.img.src = `../${fig.full}`;
    this.el.img.alt = `${obj.title} 도면/사진`;
    this.el.captionText.innerHTML = Util.formatTextBlock(
      `Fig. ${this.index + 1} of ${this.figures.length}   ${obj.title}`
    );
    this.el.original.href = `read.html#read/${fig.bookPage}`;

    // "[확인 필요]"(1차 공개 시점에 아직 못 채운 값)는 빈 칸으로도, 그
    // 글자 그대로도 화면에 보이면 안 됨 -- 그 항목은 이름표까지 통째로
    // 숨긴다. data/objects.json 안의 값 자체는 그대로 둠(나중에 채우면
    // 다시 보임)
    const isReady = (v) => v != null && v !== "[확인 필요]";
    if (isReady(obj.description)) {
      this.el.description.hidden = false;
      this.el.description.innerHTML = Util.formatTextBlock(obj.description);
    } else {
      this.el.description.hidden = true;
      this.el.description.innerHTML = "";
    }
    const specParts = [];
    if (isReady(obj.material)) specParts.push(`재료 ${obj.material}`);
    if (isReady(obj.size)) specParts.push(`크기 ${obj.size}`);
    if (isReady(obj.year)) specParts.push(`연도 ${obj.year}`);
    if (specParts.length) {
      this.el.spec.hidden = false;
      this.el.spec.innerHTML = Util.formatTextBlock(specParts.join(" · "));
    } else {
      this.el.spec.hidden = true;
      this.el.spec.innerHTML = "";
    }
    history.replaceState(null, "", `#objects/${this.index + 1}`);
  }

  next() {
    if (this.index < this.figures.length - 1) {
      this.index++;
      this.render();
    }
  }
  prev() {
    if (this.index > 0) {
      this.index--;
      this.render();
    }
  }

  bindEvents() {
    this.el.prev.addEventListener("click", () => this.prev());
    this.el.next.addEventListener("click", () => this.next());

    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") this.next();
      else if (e.key === "ArrowLeft") this.prev();
    });

    this.el.more.addEventListener("click", () => {
      const open = this.el.detail.classList.toggle("is-open");
      this.el.more.setAttribute("aria-expanded", open ? "true" : "false");
    });

    // 모바일 스와이프
    let touchStartX = null;
    this.el.root.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.touches[0].clientX;
      },
      { passive: true }
    );
    this.el.root.addEventListener(
      "touchend",
      (e) => {
        if (touchStartX === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) (dx < 0 ? this.next() : this.prev());
        touchStartX = null;
      },
      { passive: true }
    );
  }
}

/* =========================================================
   사진 화면 — 격자(기본, #photos)와 확대 보기(#photos/N)를 한 페이지
   안에서 전환한다. 사진이 전부 정사각형이라 사물 화면과 달리 비율별
   fitFrame() 계산이 필요 없음. 격자 클릭(진짜 링크 이동)은 hashchange로
   열리고, 확대 보기 안의 이전/다음·닫기는 사물 화면처럼 replaceState로
   같은 자리에서 사진만 바꾼다(한 장씩 넘길 때마다 히스토리가 쌓이지 않음)
   ========================================================= */
class PhotosScreen {
  constructor(data) {
    this.photos = data.photos;
    this.index = null; // null = 격자, 숫자 = 확대 보기 중인 사진 순서(0부터)

    this.el = {
      grid: document.getElementById("photosGrid"),
      lightbox: document.getElementById("photosLightbox"),
      stage: document.getElementById("photoStage"),
      img: document.getElementById("photoImg"),
      prev: document.getElementById("photoPrev"),
      next: document.getElementById("photoNext"),
      captionText: document.getElementById("photoCaptionText"),
    };

    this.el.grid.style.setProperty("--photos-per-row", CONFIG.photos.perRow);
    this.renderGrid();
    this.bindEvents();
    this.restoreFromHash();
    this.render();

    window.addEventListener("hashchange", () => {
      this.restoreFromHash();
      this.render();
    });
  }

  renderGrid() {
    this.el.grid.innerHTML = "";
    this.photos.forEach((p, i) => {
      const a = document.createElement("a");
      a.className = "photos-grid__item";
      a.href = `#photos/${i + 1}`;
      a.innerHTML =
        `<span class="photos-grid__frame"><img src="../${p.file}" alt="사진 ${p.number}" loading="lazy"></span>` +
        `<span class="photos-grid__caption">${p.number}</span>`;
      this.el.grid.appendChild(a);
    });
  }

  restoreFromHash() {
    const m = location.hash.match(/^#photos\/(\d+)$/);
    if (m) {
      const i = Number(m[1]) - 1;
      this.index = i >= 0 && i < this.photos.length ? i : null;
    } else {
      this.index = null;
    }
  }

  render() {
    if (this.index === null) {
      this.el.lightbox.hidden = true;
      history.replaceState(null, "", "#photos");
      return;
    }
    const p = this.photos[this.index];
    this.el.img.src = `../${p.file}`;
    this.el.img.alt = `사진 ${p.number}`;
    this.el.captionText.textContent = p.number;
    this.el.lightbox.hidden = false;
    history.replaceState(null, "", `#photos/${this.index + 1}`);
  }

  next() {
    if (this.index === null) return;
    if (this.index < this.photos.length - 1) {
      this.index++;
      this.render();
    }
  }
  prev() {
    if (this.index === null) return;
    if (this.index > 0) {
      this.index--;
      this.render();
    }
  }
  close() {
    if (this.index === null) return;
    this.index = null;
    this.render();
  }

  bindEvents() {
    this.el.prev.addEventListener("click", () => this.prev());
    this.el.next.addEventListener("click", () => this.next());

    this.el.lightbox.addEventListener("click", (e) => {
      if (e.target === this.el.lightbox) this.close();
    });

    document.addEventListener("keydown", (e) => {
      if (this.index === null) return;
      if (e.key === "ArrowRight") this.next();
      else if (e.key === "ArrowLeft") this.prev();
      else if (e.key === "Escape") this.close();
    });
  }
}

/* =========================================================
   발표 자료 화면
   중간 발표 PDF(references/midterm-presentation.pdf, 280×200mm)의
   레이아웃을 CSS(제목 띠·화살표는 css/style.css 의 .slide-band/.slide-arrow,
   비율은 container-type:size + cqw/cqh)로 재현하고, 글은 data/slides.json
   에서, 사물 첫 문단/판형/쪽수는 data/book.json에서, 책 세 권은 첫 화면과
   같은 .book3d 마크업 + buildSpineSVG() 를 그대로 재사용해 그린다(표지·
   책등·책배를 고치면 이 장도 자동으로 같이 바뀜) ---- */
class SlidesScreen {
  constructor(book, slidesData) {
    this.book = book;
    this.data = slidesData;
    // 전체 장 수는 data/slides.json의 slides 배열 n값 중 가장 큰 값으로
    // 정해진다(표지는 1번, 그 뒤로 slides 배열) -- 장을 더하거나 빼도
    // 이 값이 저절로 따라가서 "n / 전체" 표시가 안 어긋남
    this.total = Math.max(1, ...this.data.slides.map((s) => s.n));
    this.index = 1;
    this._pdfjs = null;
    this._pdfDoc = null;
    this._spreadCache = new Map();

    this.el = {
      slides: document.getElementById("slides"),
      viewport: document.getElementById("slideViewport"),
      track: document.getElementById("slideTrack"),
      prev: document.getElementById("slidePrev"),
      next: document.getElementById("slideNext"),
      count: document.getElementById("slidesCount"),
      presentBtn: document.getElementById("slidesPresentBtn"),
      presentExit: document.getElementById("slidesPresentExit"),
    };

    this.restoreFromHash();
    this.checkResume();
    this.bindEvents();
    this.render();

    // equalizeGridTitles/positionWeaveBottom 는 px 로 한 번 계산해 박아
    //두는데, 창 크기 변경이나 발표 모드 전체화면 전환처럼 슬라이드 자체
    // 크기가 바뀌면 그 값이 그대로 남아 어긋난다(실측으로 확인됨) — 슬라이드
    // 상자 크기가 바뀔 때마다 지금 보이는 장만 다시 계산한다
    this._resizeObserver = new ResizeObserver(() => this.relayoutCurrentSlide());
    this._resizeObserver.observe(this.el.viewport);
  }

  relayoutCurrentSlide() {
    const node = this.el.track.querySelector(".slide");
    if (!node) return;
    this.equalizeGridTitles(node);
    this.positionWeaveBottom(node);
  }

  /* 13번 장의 "사이트에서 보기 →" 로 나갔다가 메뉴로 돌아오면 13번이
     다시 열리게 — index.html 로 완전히 이동했다 돌아오는 거라 해시가
     아니라 sessionStorage 로 기억해 둔다 */
  checkResume() {
    const resume = sessionStorage.getItem("daesin:slides-resume");
    if (resume) {
      sessionStorage.removeItem("daesin:slides-resume");
      const n = Number(resume);
      if (n >= 1 && n <= this.total) this.index = n;
    }
  }

  restoreFromHash() {
    const m = location.hash.match(/#slides\/(\d+)/);
    if (m) {
      const n = Number(m[1]);
      if (n >= 1 && n <= this.total) this.index = n;
    }
  }

  sdata(n) {
    return this.data.slides.find((s) => s.n === n);
  }

  go(n) {
    if (n < 1 || n > this.total || n === this.index) return;
    this.index = n;
    this.render();
  }
  next() {
    this.go(this.index + 1);
  }
  prev() {
    this.go(this.index - 1);
  }

  render() {
    history.replaceState(null, "", `#slides/${this.index}`);
    this.el.count.textContent = `${this.index} / ${this.total}`;
    this.el.track.innerHTML = "";
    const node = this.buildSlide(this.index);
    this.el.track.appendChild(node);
    if (!SlidesScreen.supportsTextWrapPretty()) this.bindLastWords(node);
    this.equalizeGridTitles(node);
    this.positionWeaveBottom(node);
    // eslint-disable-next-line no-unused-expressions
    node.offsetHeight; // 바로 opacity 올리면 트랜지션이 안 먹는 경우가 있어 리플로우 강제
    requestAnimationFrame(() => node.classList.add("is-current"));
  }

  /* 네 칸(3·7·9번) 장 제목 — 제목이 한 줄로 끝나는 칸도, "—" 뒤에서 두 줄로
     꺾이는 칸도 섞여 있어, CSS 고정값으로는 "가장 긴 제목 기준"을 맞출 수
     없다(글자 크기가 바뀔 때마다 몇 줄이 될지 달라짐). 실제로 그려본 뒤
     가장 큰 높이를 재서 네 칸 모두에 그대로 적용 — 그래야 아래 사진/글이
     네 칸 전부 같은 높이에서 시작한다 */
  /* 슬라이드 8 — "장 제목의 변화"(.slide-weave-bottom)는 위 두 칸(.slide-weave)
     중 더 긴 쪽 바로 아래에 둬야 하는데, 고정 비율로는 글자 크기·화면
     비율에 따라 줄바꿈이 달라져 겹치거나 뜬다. 렌더 직후 실제 아래쪽
     끝을 재서 그 자리에 다시 꽂는다 */
  positionWeaveBottom(root) {
    const weave = root.querySelector(".slide-weave");
    const bottom = root.querySelector(".slide-weave-bottom");
    if (!weave || !bottom) return;
    requestAnimationFrame(() => {
      const slideRect = root.getBoundingClientRect();
      const weaveRect = weave.getBoundingClientRect();
      const gapPx = slideRect.height * 0.025; // 2.5cqh 정도 여유
      bottom.style.top = `${weaveRect.bottom - slideRect.top + gapPx}px`;
    });
  }

  equalizeGridTitles(root) {
    const titles = root.querySelectorAll(".slide-essay-grid__title");
    if (!titles.length) return;
    requestAnimationFrame(() => {
      titles.forEach((t) => (t.style.minHeight = ""));
      const max = Math.max(...Array.from(titles).map((t) => t.getBoundingClientRect().height));
      titles.forEach((t) => (t.style.minHeight = `${max}px`));
    });
  }

  static supportsTextWrapPretty() {
    if (SlidesScreen._textWrapPretty == null) {
      SlidesScreen._textWrapPretty = typeof CSS !== "undefined" && CSS.supports && CSS.supports("text-wrap", "pretty");
    }
    return SlidesScreen._textWrapPretty;
  }

  /* text-wrap:pretty 를 지원하지 않는 브라우저용 — 문단처럼 글이 여러 줄로
     흐르는 요소(leaf 텍스트 노드를 가진 요소)마다, 그 안의 마지막 공백을
     줄바꿈 없는 공백(nbsp)으로 바꿔 마지막 두 단어가 항상 같은 줄에 남게
     한다. nowrap span(사물 이름·따옴표 등)으로 이미 묶인 끝부분은 그 자체로
     안 끊기므로 중복 처리해도 무해하다 */
  bindLastWords(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const leafParents = new Set();
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue.trim()) leafParents.add(node.parentElement);
    }
    leafParents.forEach((el) => {
      const last = el.lastChild;
      if (last && last.nodeType === Node.TEXT_NODE) {
        const idx = last.nodeValue.lastIndexOf(" ");
        if (idx > -1) {
          last.nodeValue = last.nodeValue.slice(0, idx) + " " + last.nodeValue.slice(idx + 1);
        }
      }
    });
  }

  baseSlide(n, extraClass) {
    const el = document.createElement("div");
    el.className = `slide slide--${n}${extraClass ? " " + extraClass : ""}`;
    el.dataset.slide = n;
    return el;
  }

  /* 화살표는 PDF 2쪽에서 get_drawings()로 뽑은 선 5개를 PDF 쪽 자체의
     좌표계(793.7×566.9, 그 단위 그대로)로 그린다 — mm나 %로 한 번 옮기면
     반올림이 생겨 끝점이 어긋나므로, viewBox를 PDF 쪽 크기와 똑같이 두고
     좌표를 그대로 옮겨 적는다. stroke-width="1"도 PDF 그대로(px로 따로
     정하지 않음) — SVG가 슬라이드 크기에 맞춰 늘어나면서 선 굵기도 PDF와
     같은 비율로 저절로 가늘어진다. 꼭짓점(765.15,84.70)에서 2·3·4번 선이,
     왼쪽 아래에서 3·5번 선이 정확히 맞닿고, 위쪽은 4·5번 선이 떨어진
     열린 삼각형 — 선끼리 교차하거나 삐져나가지 않는 원본 그대로의 모양 */
  titleBand(title) {
    const wrap = document.createElement("div");
    wrap.className = "slide-titlebar";
    wrap.innerHTML =
      '<div class="slide-band"></div>' +
      '<svg class="slide-arrow" viewBox="0 0 793.7 566.9" preserveAspectRatio="none">' +
      '<g stroke="#5e5e5e" stroke-width="1" fill="none" stroke-linecap="butt">' +
      '<line x1="389.28" y1="63.77" x2="685.76" y2="63.77" />' +
      '<line x1="685.76" y1="63.77" x2="765.15" y2="84.70" />' +
      '<line x1="747.49" y1="90.98" x2="765.15" y2="84.70" />' +
      '<line x1="765.15" y1="84.70" x2="755.80" y2="71.49" />' +
      '<line x1="749.63" y1="70.78" x2="747.37" y2="91.17" />' +
      '</g></svg>';
    wrap.querySelector(".slide-band").textContent = title;
    return wrap;
  }

  buildSlide(n) {
    switch (n) {
      case 1: return this.renderCover();
      case 2: return this.renderBulletsSlide(2);
      case 3: return this.renderSemesterWork();
      case 4: return this.renderParagraphSlide(4);
      case 5: return this.renderBulletsSlide(5);
      case 6: return this.renderContentFormat();
      case 7: return this.renderObjectEssays("text");
      case 8: return this.renderConceptWeave();
      case 9: return this.renderObjectEssays("graphic");
      case 10: return this.renderBookResult();
      case 11: return this.renderBookSpreads();
      case 12: return this.renderWebEbook();
      case 13: return this.renderQRCode();
      case 14: return this.renderTeacherSignoff();
      default: return this.baseSlide(n);
    }
  }

  renderCover() {
    const el = this.baseSlide(1, "slide--cover");
    const info = document.createElement("div");
    info.className = "slide__info-row";
    this.data.cover.infoRow.forEach((t) => {
      const span = document.createElement("span");
      span.innerHTML = Util.formatSlideText(t);
      info.appendChild(span);
    });
    el.appendChild(info);

    // 사선 그림 — PDF 1쪽 get_drawings() 로 뽑은 선 4개를 mm 좌표 그대로
    const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    lines.setAttribute("class", "slide-cover-lines");
    lines.setAttribute("viewBox", "0 0 280 200");
    lines.innerHTML =
      '<path d="M 90.68 89.41 L 197.88 117.37 M 173.91 125.84 L 197.94 117.19 M 198.06 117.60 L 185.00 100.02 M 177.11 99.21 L 173.57 125.90" />';
    el.appendChild(lines);

    const title = document.createElement("p");
    title.className = "slide-cover-title";
    title.innerHTML = Util.formatSlideText(this.data.cover.title);
    el.appendChild(title);
    return el;
  }

  /* 슬라이드 2(주제)·5(목적과 의도) — 인용/▷ 또는 ▽ 글머리 목록 */
  renderBulletsSlide(n) {
    const d = this.sdata(n);
    const el = this.baseSlide(n);
    el.appendChild(this.titleBand(d.title));
    const body = document.createElement("div");
    body.className = "slide-body";
    if (d.quote) {
      const q = document.createElement("p");
      q.className = "slide-quote";
      q.innerHTML = Util.formatSlideText(d.quote);
      body.appendChild(q);
    }
    (d.bullets || []).forEach((b) => {
      const p = document.createElement("p");
      p.className = d.quote ? "slide-bullet slide-bullet--indent" : "slide-bullet slide-bullet--triangle";
      p.innerHTML = Util.formatSlideText(b);
      body.appendChild(p);
    });
    el.appendChild(body);
    return el;
  }

  /* 슬라이드 4('대신'의 뜻) — 줄바꿈 있는 문단 여러 개 */
  renderParagraphSlide(n) {
    const d = this.sdata(n);
    const el = this.baseSlide(n);
    el.appendChild(this.titleBand(d.title));
    const body = document.createElement("div");
    body.className = "slide-body";
    d.paragraphs.forEach((text) => {
      const p = document.createElement("p");
      p.innerHTML = Util.formatSlideText(text);
      body.appendChild(p);
    });
    el.appendChild(body);
    return el;
  }

  renderContentFormat() {
    const d = this.sdata(6);
    const el = this.baseSlide(6);
    el.appendChild(this.titleBand(d.title));
    const cols = document.createElement("div");
    cols.className = "slide-cols";

    const makeCol = (colData, extraClass) => {
      const col = document.createElement("div");
      col.className = `slide-cols__col${extraClass ? " " + extraClass : ""}`;
      const h = document.createElement("p");
      h.className = "slide-cols__heading";
      h.textContent = colData.heading;
      col.appendChild(h);
      colData.items.forEach((item) => {
        const p = document.createElement("p");
        p.className = "slide-cols__item";
        p.innerHTML = Util.formatSlideText(item.text);
        if (item.note) {
          const note = document.createElement("span");
          note.className = "slide-cols__note";
          note.innerHTML = Util.formatSlideText(item.note);
          p.appendChild(note);
        }
        col.appendChild(p);
      });
      return col;
    };

    cols.appendChild(makeCol(d.toc, "slide-cols__col--wide"));
    cols.appendChild(makeCol(d.composition));
    el.appendChild(cols);
    return el;
  }

  /* 사물 네 챕터(object 필드가 있는 챕터)를 책 순서 그대로 */
  objectChapters() {
    return this.book.chapters.filter((c) => c.object);
  }

  /* 챕터 시작쪽부터 글이 있는 첫 쪽을 찾아 그 첫 문단을 돌려준다 —
     인디자인에서 글이 바뀌면 data/book.json 도 다시 만들어지므로
     여기서 쪽 번호를 손으로 적어두지 않고 그때그때 찾는다 */
  firstChapterParagraph(chapter) {
    for (let p = chapter.startPage; p <= chapter.endPage; p++) {
      const page = this.book.pages[String(p)];
      if (page && page.paragraphs && page.paragraphs.length) {
        return page.paragraphs[0].trim();
      }
    }
    return "";
  }

  /* 슬라이드 7(사물을 주어로 쓴 글)과 9(이미지 언어) — 네 칸 틀을
     공유하고, 위 칸 제목(장 제목)과 칸 폭·위치가 정확히 같아서 7↔9를
     넘겨도 같은 자리에 글 대신 그래픽이 나타난다. 3번(네 학기 동안의
     작업)도 같은 틀을 쓰되 칸 제목이 "사물명 · 시기"라 renderSemesterWork
     가 직접 그린다(장 제목이 아니라서 이 함수는 그대로 재사용하지 않음) */
  renderObjectEssays(mode) {
    const n = mode === "graphic" ? 9 : 7;
    const d = this.sdata(n);
    const el = this.baseSlide(n);
    el.appendChild(this.titleBand(d.title));

    const grid = document.createElement("div");
    grid.className = "slide-essay-grid";
    const chapters = this.objectChapters();
    const graphics = (d.graphics) || {};

    chapters.forEach((chapter) => {
      const col = document.createElement("div");
      col.className = "slide-essay-grid__col";
      const title = document.createElement("p");
      title.className = "slide-essay-grid__title";
      title.innerHTML = Util.formatSlideText(chapter.title);
      col.appendChild(title);

      if (mode === "graphic") {
        const g = document.createElement("div");
        g.className = "slide-essay-grid__graphic";
        const src = graphics[chapter.object];
        if (src) {
          const img = document.createElement("img");
          img.src = `../${src}`;
          img.alt = chapter.title;
          g.appendChild(img);
        } else {
          g.innerHTML = '<p style="color:var(--slide-gray-label);">그래픽 선택 대기 중</p>';
        }
        col.appendChild(g);
      } else {
        const body = document.createElement("div");
        body.className = "slide-essay-grid__body";
        body.innerHTML = Util.formatSlideText(this.firstChapterParagraph(chapter));
        col.appendChild(body);
      }
      grid.appendChild(col);
    });

    el.appendChild(grid);
    const footer = document.createElement("p");
    footer.className = "slide-footer-line";
    footer.innerHTML = Util.formatSlideText(d.footer);
    el.appendChild(footer);
    return el;
  }

  renderConceptWeave() {
    const d = this.sdata(8);
    const el = this.baseSlide(8);
    el.appendChild(this.titleBand(d.title));

    const weave = document.createElement("div");
    weave.className = "slide-weave";

    const left = document.createElement("div");
    left.className = "slide-weave__col";
    const lh = document.createElement("p");
    lh.className = "slide-weave__heading";
    lh.textContent = d.left.heading;
    left.appendChild(lh);
    d.left.items.forEach((text) => {
      const p = document.createElement("p");
      p.className = "slide-bullet";
      p.innerHTML = Util.formatSlideText(text);
      left.appendChild(p);
    });
    const note = document.createElement("p");
    note.className = "slide-weave__note";
    note.innerHTML = Util.formatSlideText(d.left.note);
    left.appendChild(note);

    const right = document.createElement("div");
    right.className = "slide-weave__col";
    const rh = document.createElement("p");
    rh.className = "slide-weave__heading";
    rh.textContent = d.right.heading;
    right.appendChild(rh);
    const chain = document.createElement("div");
    chain.className = "slide-weave__chain";
    d.right.chain.forEach((text, i) => {
      if (i > 0) {
        const arrow = document.createElement("div");
        arrow.className = "slide-weave__chain-arrow";
        arrow.textContent = "↓";
        chain.appendChild(arrow);
      }
      const item = document.createElement("div");
      item.className = "slide-weave__chain-item";
      item.innerHTML = Util.formatSlideText(text);
      chain.appendChild(item);
    });
    right.appendChild(chain);

    weave.appendChild(left);
    weave.appendChild(right);
    el.appendChild(weave);

    // "장 제목의 변화"는 왼쪽/오른쪽 어느 흐름에도 속하지 않는 별도 결론이라
    // 칸을 나누지 않고 두 칸 아래에 전체 폭으로 — 오른쪽 칸만 더 빽빽해지는
    // 것을 막고(칸 폭으로 넘침 해결), 긴 줄도 한 줄에 더 많이 들어가게 함
    const bottom = document.createElement("div");
    bottom.className = "slide-weave-bottom";
    const bh = document.createElement("p");
    bh.className = "slide-weave__heading";
    bh.textContent = d.bottom.heading;
    bottom.appendChild(bh);
    const bt = document.createElement("p");
    bt.innerHTML = Util.formatSlideText(d.bottom.text);
    bottom.appendChild(bt);
    el.appendChild(bottom);
    return el;
  }

  /* 슬라이드 3 — 네 학기 동안의 작업. 7번/9번과 같은 네 칸 틀(slide-essay-grid)
     을 그대로 써서 칸 위치·폭을 맞추고, 칸 제목만 장 제목 대신 "사물명 · 시기"로
     바꾼다. 사진·3D 이미지는 사용자가 고른 뒤 data/slides.json의 photos/renders
     에 채워진다 — 고르기 전에는 자리만 비워 둔다 */
  renderSemesterWork() {
    const d = this.sdata(3);
    const el = this.baseSlide(3);
    el.appendChild(this.titleBand(d.title));

    const grid = document.createElement("div");
    grid.className = "slide-essay-grid";
    const chapters = this.objectChapters();
    const photos = d.photos || {};
    const renders = d.renders || {};

    chapters.forEach((chapter) => {
      const col = document.createElement("div");
      col.className = "slide-essay-grid__col slide-essay-grid__col--stack";
      const era = d.eras[chapter.object];
      const title = document.createElement("p");
      title.className = "slide-essay-grid__title";
      // 이름 자체와 "· 연도" 는 각각 한 덩어리로 묶고, 둘 사이(띄어쓰기 한 칸)
      // 에서만 줄이 바뀔 수 있게 — 칸이 좁아도 이름 중간이나 "·"와 숫자
      // 사이에서는 절대 안 끊김
      title.innerHTML = era
        ? `<span class="text-block__nowrap">${era.name}</span> <span class="text-block__nowrap">· ${era.year}</span>`
        : chapter.title;
      col.appendChild(title);

      const photoSrc = photos[chapter.object];
      const photoWrap = document.createElement("div");
      photoWrap.className = "slide-essay-grid__photo";
      photoWrap.innerHTML = photoSrc
        ? `<img src="../${photoSrc}" alt="${chapter.title} 사진">`
        : '<p style="color:var(--slide-gray-label);">사진 선택 대기 중</p>';
      col.appendChild(photoWrap);

      const renderSrc = renders[chapter.object];
      const renderWrap = document.createElement("div");
      renderWrap.className = "slide-essay-grid__render";
      renderWrap.innerHTML = renderSrc
        ? `<img src="../${renderSrc}" alt="${chapter.title} 3D 이미지">`
        : '<p style="color:var(--slide-gray-label);">3D 이미지 선택 대기 중</p>';
      col.appendChild(renderWrap);

      grid.appendChild(col);
    });

    el.appendChild(grid);
    return el;
  }

  /* 슬라이드 10 — 결과:책. 사진이 아니라 첫 화면과 같은 .book3d 마크업 +
     buildSpineSVG() 를 그대로 써서 그린다 — 표지·책등·책배 코드를 고치면
     이 장도 자동으로 같이 바뀐다 */
  renderBookResult() {
    const d = this.sdata(10);
    const el = this.baseSlide(10);
    el.appendChild(this.titleBand(d.title));

    const wrap = document.createElement("div");
    wrap.className = "slide-books";

    const info = document.createElement("div");
    info.className = "slide-books__info";
    const meta = this.book.meta;
    const displayFormat = meta.displayFormat || meta.format;
    const displayPageCount = meta.displayPageCount || `${meta.pageCount}쪽`;
    const formatLine = displayFormat ? `${displayFormat.widthMM} × ${displayFormat.heightMM} mm, ${displayPageCount}` : "";
    info.innerHTML = Util.formatSlideText(`대신하는 사물\n${formatLine}\n${d.bindingLabel}`);
    wrap.appendChild(info);

    const stage = document.createElement("div");
    stage.className = "slide-books__stage";
    const angles = [0, 180, CONFIG.rotation.restAngle];
    angles.forEach((angle, i) => {
      const book = this.buildStaticBook3D(angle, `slideBook${i}`);
      stage.appendChild(book);
    });
    wrap.appendChild(stage);
    el.appendChild(wrap);
    const shadow = document.createElement("div");
    shadow.className = "slide-books__shadow";
    el.appendChild(shadow);
    return el;
  }

  buildStaticBook3D(angleDeg, idSuffix) {
    const book = document.createElement("div");
    book.className = "book3d";
    book.id = idSuffix;
    book.style.setProperty("--book-angle", `${angleDeg}deg`);
    const pageCount = this.book.meta.pageCount || 104;
    const backN = String(pageCount).padStart(3, "0");
    const foreEdgeSrc = this.book.meta.foreEdgeImage ? `../${this.book.meta.foreEdgeImage}` : "";
    book.innerHTML = `
      <div class="book3d__face book3d__face--front"><img src="../images/pages/full/001.webp" alt="앞표지"></div>
      <div class="book3d__face book3d__face--back"><img src="../images/pages/full/${backN}.webp" alt="뒤표지"></div>
      <div class="book3d__face book3d__face--spine"></div>
      <div class="book3d__face book3d__face--foredge">${foreEdgeSrc ? `<img src="${foreEdgeSrc}" alt="">` : ""}</div>
      <div class="book3d__face book3d__face--top"></div>
      <div class="book3d__face book3d__face--bottom"></div>`;
    const spineFace = book.querySelector(".book3d__face--spine");
    requestAnimationFrame(() => {
      const rect = spineFace.getBoundingClientRect();
      const svg = buildSpineSVG(Math.max(1, rect.width), Math.max(1, rect.height));
      spineFace.innerHTML = "";
      spineFace.appendChild(svg);
    });
    return book;
  }

  /* 슬라이드 11 — 결과:책 속. 읽기 화면과 같은 pdf.js 렌더링을 재사용하되,
     StPageFlip 없이 펼침면을 캔버스 하나에 통째로 그리고, 그 위에 읽기
     화면과 똑같은 .pf-page__border(밝은/어두운 쪽 규칙)를 겹쳐 그린다 */
  async ensurePdf() {
    if (this._pdfDoc) return this._pdfDoc;
    const [pdfjsLib] = await Promise.all([import("../lib/pdfjs/pdf.min.mjs")]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = "../lib/pdfjs/pdf.worker.min.mjs";
    this._pdfjs = pdfjsLib;
    const loadingTask = pdfjsLib.getDocument(CONFIG.pageTurn.pdfPath);
    this._pdfDoc = await loadingTask.promise;
    return this._pdfDoc;
  }

  pdfPageForBookPage(bp) {
    const entry = this.book.meta.spreads.find((s) => s.bookPages.includes(bp));
    return entry ? entry.pdfPage : null;
  }

  renderBookSpreads() {
    const d = this.sdata(11);
    const el = this.baseSlide(11);
    el.appendChild(this.titleBand(d.title));
    const wrap = document.createElement("div");
    wrap.className = "slide-spreads";

    d.spreads.forEach((firstPage) => {
      const item = document.createElement("div");
      item.className = "slide-spreads__item";
      const canvasWrap = document.createElement("div");
      canvasWrap.className = "slide-spreads__canvas-wrap";
      canvasWrap.style.position = "relative";
      item.appendChild(canvasWrap);
      const label = document.createElement("span");
      label.className = "slide-spreads__label";
      label.textContent = `${firstPage}—${firstPage + 1}`;
      item.appendChild(label);
      wrap.appendChild(item);
      this.paintSpread(firstPage, canvasWrap);
    });

    el.appendChild(wrap);
    return el;
  }

  async paintSpread(firstBookPage, wrapEl) {
    try {
      const pdfDoc = await this.ensurePdf();
      const pdfPageNum = this.pdfPageForBookPage(firstBookPage);
      if (!pdfPageNum) return;
      const page = await pdfDoc.getPage(pdfPageNum);
      const dpr = window.devicePixelRatio || 1;
      const baseViewport = page.getViewport({ scale: 1 });
      const targetCssWidth = 700;
      const cssScale = targetCssWidth / baseViewport.width;
      const viewport = page.getViewport({ scale: cssScale * dpr });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;
      wrapEl.appendChild(canvas);

      const darkPages = this.book.meta.darkPages || [];
      const leftBorder = document.createElement("div");
      leftBorder.className = "pf-page__border --left-of-spread";
      if (darkPages.includes(firstBookPage)) leftBorder.classList.add("--dark");
      leftBorder.style.cssText = "position:absolute;left:0;top:0;width:50%;height:100%;";
      const rightBorder = document.createElement("div");
      rightBorder.className = "pf-page__border";
      if (darkPages.includes(firstBookPage + 1)) rightBorder.classList.add("--dark");
      rightBorder.style.cssText = "position:absolute;left:50%;top:0;width:50%;height:100%;";
      wrapEl.appendChild(leftBorder);
      wrapEl.appendChild(rightBorder);
    } catch (e) {
      console.error("[발표 자료] 펼침면 렌더 실패:", e);
    }
  }

  renderWebEbook() {
    const d = this.sdata(12);
    const el = this.baseSlide(12);
    el.appendChild(this.titleBand(d.title));
    const wrap = document.createElement("div");
    wrap.className = "slide-screens";
    d.screens.forEach((s) => {
      const item = document.createElement("div");
      item.className = "slide-screens__item";
      const a = document.createElement("a");
      a.href = s.href;
      const img = document.createElement("img");
      img.src = `../images/slides/screen-${s.href.replace(".html", "")}.webp`;
      img.alt = s.label;
      a.appendChild(img);
      item.appendChild(a);
      const label = document.createElement("span");
      label.className = "slide-screens__label";
      label.textContent = s.label;
      item.appendChild(label);
      wrap.appendChild(item);
    });
    el.appendChild(wrap);

    const caption = document.createElement("p");
    caption.className = "slide-screens-caption";
    caption.innerHTML = Util.formatSlideText(d.caption);
    el.appendChild(caption);

    const siteBtn = document.createElement("a");
    siteBtn.className = "slide-site-btn";
    siteBtn.href = "../index.html";
    siteBtn.textContent = d.siteButton;
    siteBtn.addEventListener("click", (e) => {
      e.preventDefault();
      // 이 버튼은 12번 장(웹 이북)에 있음 -- 사이트를 보고 메뉴로 돌아오면
      // 이 장으로 다시 열리게 한다. (예전엔 "13"으로 적혀 있었는데, 그때는
      // 웹 이북이 13번 장이었다가 이후 12번으로 당겨진 뒤 안 고쳐져
      // 있었던 것으로 보임 -- this.total이 12로 고정돼 있던 동안은 범위를
      // 벗어나 늘 무시됐지만, 스승 서명 장이 생겨 total이 13이 되면서
      // 엉뚱하게 그 장으로 돌아가 버리는 문제가 될 뻔해서 바로잡음)
      sessionStorage.setItem("daesin:slides-resume", "12");
      const exitAndGo = () => {
        window.location.href = "../index.html";
      };
      if (document.fullscreenElement) {
        document.exitFullscreen().then(exitAndGo).catch(exitAndGo);
      } else {
        exitAndGo();
      }
    });
    el.appendChild(siteBtn);
    return el;
  }

  /* 13번 장 — 웹 이북 주소(QR 코드). 다른 장과 같은 제목 띠·화살표를
     쓰고, QR 코드는 제목 띠 왼쪽 끝에 맞춰 그 아래 남은 공간의 세로
     가운데에 두고, 바로 아래에 링크 글씨 한 줄(줄바꿈 없음) */
  renderQRCode() {
    const d = this.sdata(13);
    const el = this.baseSlide(13);
    el.appendChild(this.titleBand(d.title));
    const wrap = document.createElement("div");
    wrap.className = "slide-qr";
    const img = document.createElement("img");
    img.className = "slide-qr__code";
    img.src = "../images/qr-code.svg";
    img.alt = `QR 코드 — ${d.url}`;
    wrap.appendChild(img);
    const link = document.createElement("p");
    link.className = "slide-qr__link";
    link.textContent = d.linkLabel;
    wrap.appendChild(link);
    el.appendChild(wrap);
    return el;
  }

  /* 마지막 장(14번) — 스승 서명. 제목 띠·화살표·사각형·선 없이, "스승
     서명" 글자와 서명할 빈 칸(보이지 않는 자리 상자)만 둔다. 나머지는
     전부 흰 여백 */
  renderTeacherSignoff() {
    const d = this.sdata(14);
    const el = this.baseSlide(14);
    const wrap = document.createElement("div");
    wrap.className = "slide-signoff";
    const label = document.createElement("p");
    label.className = "slide-signoff__label";
    label.textContent = d.label;
    wrap.appendChild(label);
    const box = document.createElement("div");
    box.className = "slide-signoff__box";
    wrap.appendChild(box);
    el.appendChild(wrap);
    return el;
  }

  togglePresent() {
    const presenting = this.el.slides.classList.toggle("is-presenting");
    if (presenting) {
      this.el.slides.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  bindEvents() {
    this.el.prev.addEventListener("click", () => this.prev());
    this.el.next.addEventListener("click", () => this.next());
    this.el.presentBtn.addEventListener("click", () => this.togglePresent());

    document.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") this.next();
      else if (e.key === "ArrowLeft") this.prev();
      else if (e.key === "Escape" && this.el.slides.classList.contains("is-presenting")) {
        this.el.slides.classList.remove("is-presenting");
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      }
    });

    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) this.el.slides.classList.remove("is-presenting");
    });

    window.addEventListener("hashchange", () => {
      this.restoreFromHash();
      this.render();
    });

    let touchStartX = null;
    this.el.viewport.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.touches[0].clientX;
      },
      { passive: true }
    );
    this.el.viewport.addEventListener(
      "touchend",
      (e) => {
        if (touchStartX === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 40) (dx < 0 ? this.next() : this.prev());
        touchStartX = null;
      },
      { passive: true }
    );
  }
}

/* =========================================================
   그리기 화면 — data/drawings.json의 점·선 데이터로 책 84—85쪽 '점과 선'
   그래픽 4개를 사용자가 번호 순서대로 직접 이어 완성한다.

   렌더링을 SVG(점·선)와 번호 라벨(일반 HTML, .draw-labels)로 나눈
   이유: 번호는 화면에서 항상 같은 작은 글자 크기로 보여야 하는데(확대
   돼도 커지면 안 됨), SVG 안의 <text>는 viewBox 배율을 그대로 따라가
   커지거나 작아진다 — 라벨만 별도 레이어로 빼서 SVG의 화면 위치를
   getScreenCTM()으로 구해 절대 위치로 겹친다.

   화면에 보이는 모든 것(번호 표시·다음 차례 점·실제로 그려지는 선)은
   "완료 단계 수(completedStep, 0..steps.length)" 숫자 하나와 data.steps
   배열에서만 계산한다 — strokeIdx/segIdx처럼 서로 다른 두 값을 나란히
   들고 다니다 어긋나는 일이 없게, 상태는 이 정수 하나뿐이다.
     - 다음 차례 단계 = steps[completedStep]. 다음 차례 점 = 그 단계의 점.
     - 번호 k가 보이는 조건: 그 점을 처음 쓰는 단계면 처음부터 보임.
       다시 쓰는 단계면 completedStep >= (그 단계 번호 - 1)일 때만 보임
       (0.3초 서서히 나타남).
     - 다음 차례 점에 닿으면 그 단계의 선(edgeId) 하나만 긋고 completedStep
       을 1 올린다. steps.length에 닿으면 완성.
   (이전에는 strokeIdx+segIdx 두 값과, 걷는 순서를 다시 한 번 {start,
   segments} 묶음으로 풀어낸 뒤 그 "자리(posIdx)"마다 번호를 미리
   스케줄링하는 방식이었다 — 묶음을 만드는 시점과 번호를 드러내는 시점이
   분리돼 있어, 정작 처음부터 보여야 할 '처음 쓰는 번호'까지 묶음을 다
   훑기 전에는 안 보이는 버그로 이어졌다. 이 방식은 전부 지우고, 아래처럼
   매 순간 completedStep 하나에서 바로 계산한다.) */
// data/drawings.json을 고칠 때마다 이 값을 올려서, 일반 새로고침만으로도
// 새 데이터가 쓰이게 한다 (캐시 버전 표시, 날짜 문자열이면 충분)
const DRAW_DATA_VERSION = "2026-11-30b";
// 4번 그래픽(책버팀개)만 다른 세 그래픽보다 보이는 크기가 커서, 전체를
// 0.8배로 줄인다 — 점 좌표(data) 자체는 그대로 두고, 화면에 맞추는
// 배율(fitStage)에만 곱해서 점·선·번호가 전부 같은 비율로 함께 줄어들게 함
const DISPLAY_SCALE_OVERRIDE = { bookend: 0.8 };

/* 3-3: 페이지를 열 때 data.steps가 지켜야 할 규칙을 스스로 검사해 콘솔에
   남긴다 — 그래픽/단계 번호와 이유를 구체적으로 적어, 데이터를 다시 손볼
   때 눈으로 훑지 않아도 바로 어디가 깨졌는지 알 수 있게 한다. */
function validateDrawingData(gid, data) {
  const errors = [];
  const dotIds = (data.dots || []).map((d) => d.id);
  const dotIdSet = new Set();
  dotIds.forEach((id) => {
    if (id == null || id === "") errors.push(`점 id가 비어 있음`);
    else if (dotIdSet.has(id)) errors.push(`점 id ${id}가 중복됨`);
    dotIdSet.add(id);
  });
  const edges = {};
  (data.edges || []).forEach((e) => (edges[e.id] = e));
  const usedEdgeIds = [];
  let prevDotId = null;
  (data.steps || []).forEach((step) => {
    if (!dotIdSet.has(step.dotId)) {
      errors.push(`단계 ${step.n}: 존재하지 않는 점 id(${step.dotId})를 가리킴`);
    }
    if (step.isStrokeStart) {
      if (step.edgeId != null) errors.push(`단계 ${step.n}: 획의 첫 단계인데 edgeId가 있음`);
    } else {
      const edge = edges[step.edgeId];
      if (!edge) {
        errors.push(`단계 ${step.n}: 존재하지 않는 선 id(${step.edgeId})를 가리킴`);
      } else {
        usedEdgeIds.push(step.edgeId);
        const pair = new Set([edge.from, edge.to]);
        if (prevDotId == null || !pair.has(prevDotId) || !pair.has(step.dotId)) {
          errors.push(
            `단계 ${step.n}: 선 ${step.edgeId}(${edge.from}-${edge.to})이 바로 앞 점(${prevDotId})과 이 단계 점(${step.dotId})을 잇지 않음`
          );
        }
      }
    }
    prevDotId = step.dotId;
  });
  const allEdgeIds = Object.keys(edges);
  const usedSet = new Set(usedEdgeIds);
  const missing = allEdgeIds.filter((id) => !usedSet.has(id));
  if (missing.length) errors.push(`어느 단계에서도 그려지지 않은 선: ${missing.join(", ")}`);
  const counts = {};
  usedEdgeIds.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
  const dup = Object.keys(counts).filter((id) => counts[id] > 1);
  if (dup.length) errors.push(`두 번 이상 그려진 선: ${dup.join(", ")}`);

  if (errors.length) {
    console.error(`[그리기] "${gid}" 데이터 검사 실패 (${errors.length}건):`);
    errors.forEach((msg) => console.error(`  - ${msg}`));
  }
  return errors;
}

class DrawScreen {
  constructor(book, drawingsData) {
    this.book = book;
    this.drawings = drawingsData;
    this.keys = Object.keys(drawingsData);
    this.index = 0;
    this.debug = new URLSearchParams(location.search).get("debug") === "1";

    Object.entries(drawingsData).forEach(([gid, data]) => validateDrawingData(gid, data));

    this.el = {
      stage: document.getElementById("drawStage"),
      wrap: document.getElementById("drawSvgWrap"),
      svg: document.getElementById("drawSvg"),
      labels: document.getElementById("drawLabels"),
      result: document.getElementById("drawResult"),
      resultName: document.getElementById("drawResultName"),
      seeInBook: document.getElementById("drawSeeInBook"),
      position: document.getElementById("drawPosition"),
      redo: document.getElementById("drawRedo"),
      prev: document.getElementById("drawPrev"),
      next: document.getElementById("drawNext"),
    };

    this.HIT_RADIUS_PX = 14;
    // locked 그래픽(3·4번)만 쓰는 고정 거리 -- 기준 커밋(5f6b4ed)의 값 그대로
    this.LABEL_DIST_PX = 13;
    this.LABEL_FONT_PX = 10; // css .draw-label의 font-size와 맞춰 둠(여유 계산에 씀)

    if (this.debug) {
      this.el.debugHud = document.createElement("div");
      this.el.debugHud.className = "draw-debug-hud";
      this.el.stage.appendChild(this.el.debugHud);
    }

    this.restoreFromHash();
    this.bindEvents();
    this.render();

    window.addEventListener("hashchange", () => {
      this.restoreFromHash();
      this.render();
    });
    // 틀 크기가 바뀔 때마다(창 크기 변경 등) 그래픽 크기와 번호 위치를
    // 다시 계산 — SlidesScreen의 같은 패턴 참고
    this._resizeObserver = new ResizeObserver(() => {
      this.fitStage();
      this.updateLabelPositions();
    });
    this._resizeObserver.observe(this.el.stage);
  }

  /* 틀(.draw-stage) 안에 들어가는 가장 큰 크기를 원본 비율 그대로 계산해
     .draw-svg-wrap에 직접 px로 넣고, SVG의 viewBox도 여기서 함께 정한다.

     점 좌표가 그려지는 범위(0..data.width, 0..data.height)를 viewBox로
     그대로 쓰면, 가장자리에 있는 점은 그 절반이 잘려 보인다(점은 중심
     좌표만 범위 안에 있으면 되는데, 반지름만큼은 범위 밖으로 삐져나가기
     때문 — 다음 차례로 커진 점(1.4배)이나 그 옆 번호는 더 많이 삐져나감).
     그래서 viewBox 네 변에 최소 "다음 차례 점의 반지름(1.4배) + 번호 글자
     높이 + 4px"만큼 여유를 더해, 잘아내는(overflow:hidden) 대신 애초에
     그 요소들이 들어갈 자리를 마련해 둔다. */
  fitStage() {
    const data = this.currentData();
    if (!data) return;
    const displayScale = this.displayScale || 1;
    const stageRect = this.el.stage.getBoundingClientRect();
    const cs = getComputedStyle(this.el.stage);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const availW = stageRect.width - padX;
    const availH = stageRect.height - padY;

    // 번호 글자 높이·4px는 화면 px 단위라 점 좌표 단위로 환산해야 하는데,
    // 그 환산 배율 자체가 여유 크기에 따라(여유가 생기면 그래픽이 살짝
    // 작아지므로) 달라진다 -- 여유 없는 배율로 먼저 근사한다. 여유가
    // 전체 크기에 비해 작아 이 근사의 오차는 무시할 만함
    const approxScale = Math.min(availW / data.width, availH / data.height) * displayScale;
    const labelHeightPx = this.LABEL_FONT_PX * displayScale;
    // 번호가 여러 개 모인 자리("3 · 8")는 숫자 하나보다 훨씬 넓을 수
    // 있어, 그런 자리가 가장자리 쪽에 놓이면 이 기본 여유로는 모자랄 수
    // 있다 -- computeLabelLayout이 실제 자리를 정한 뒤 모자라면
    // labelExtraMargin에 필요한 만큼을 기록해 두고 fitStage를 다시 부른다
    const margin = data.dotRadius * 1.4 + (labelHeightPx + 4) / approxScale + (this.labelExtraMargin || 0);
    const paddedW = data.width + margin * 2;
    const paddedH = data.height + margin * 2;
    const scale = Math.min(availW / paddedW, availH / paddedH);

    this.el.wrap.style.width = `${paddedW * scale * displayScale}px`;
    this.el.wrap.style.height = `${paddedH * scale * displayScale}px`;
    this.el.svg.setAttribute("viewBox", `${-margin} ${-margin} ${paddedW} ${paddedH}`);
    this._viewBoxMargin = margin;
  }

  restoreFromHash() {
    const m = location.hash.match(/^#draw\/(\d+)$/);
    if (m) {
      const i = Number(m[1]) - 1;
      this.index = i >= 0 && i < this.keys.length ? i : 0;
    }
  }

  currentData() {
    return this.drawings[this.keys[this.index]];
  }

  /* ---- 한 그래픽을 처음부터 그린다(점·획 상태 초기화) ---- */
  render() {
    history.replaceState(null, "", `#draw/${this.index + 1}`);
    const data = this.currentData();
    // locked: true인 그래픽(3·4번, 등받이 없는 의자·책버팀개)은 기준
    // 커밋(5f6b4ed)의 번호 표시·자리 계산 방식을 그대로 쓴다 -- 1·2번을
    // 고치며 새로 바꾼 아래 코드(세 가지 상태, 8방향 자리 계산)가 3·4번을
    // 다시 건드리는 일이 없도록, 이번 작업에서 3·4번의 데이터·동작은
    // 전혀 바꾸지 않는다
    this.locked = !!data.locked;
    this.displayScale = DISPLAY_SCALE_OVERRIDE[this.keys[this.index]] || 1;
    this.labelExtraMargin = 0; // computeLabelLayout 이후, 넓은 번호 자리가 밀려나오면 채워짐
    this.steps = data.steps;
    this.completedStep = 0;
    this.activeDot = null;
    this.isDragging = false;
    this.completed = false;

    this.dotsByN = {};
    data.dots.forEach((d) => (this.dotsByN[d.id] = d));
    this.edgesById = {};
    (data.edges || []).forEach((e) => (this.edgesById[e.id] = e));

    if (this.locked) {
      this.computeGhostScheduleLocked(data);
      this.adjacencyOffsets = this.computeLabelOffsetsLocked(data);
    } else {
      this.computeFirstStepOfDot(data);
    }

    const svg = this.el.svg;
    svg.innerHTML = "";
    this.fitStage(); // viewBox도 여기서 함께 정해짐(여유 포함)

    this.doneGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    svg.appendChild(this.doneGroup);

    // 점에 닿지 않는 원본 선(처음부터 그려져 있는 선)이 있으면 처음부터
    // 영구히 그려 둔다 -- 그릴 때 완성된 선과 똑같은 모양으로 취급
    (data.preDrawnLines || []).forEach((pl) => {
      let el;
      if (pl.type === "curve") {
        el = document.createElementNS("http://www.w3.org/2000/svg", "path");
        el.setAttribute("d", pl.d);
      } else {
        el = document.createElementNS("http://www.w3.org/2000/svg", "line");
        el.setAttribute("x1", pl.x1);
        el.setAttribute("y1", pl.y1);
        el.setAttribute("x2", pl.x2);
        el.setAttribute("y2", pl.y2);
      }
      el.setAttribute("class", "draw-line--done");
      el.setAttribute("stroke-width", data.strokeWidth);
      this.doneGroup.appendChild(el);
    });

    this.trackingPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    this.trackingPath.setAttribute("class", "draw-line--tracking");
    svg.appendChild(this.trackingPath);

    this.dotEls = {};
    data.dots.forEach((d) => {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", d.x);
      c.setAttribute("cy", d.y);
      c.setAttribute("r", data.dotRadius);
      c.setAttribute("class", "draw-dot");
      svg.appendChild(c);
      this.dotEls[d.id] = c;
    });

    this.el.labels.innerHTML = "";
    const labelFontPx = this.LABEL_FONT_PX * this.displayScale;

    if (this.locked) {
      // locked 그래픽: 기준 커밋 그대로 -- 점을 처음 쓰는 번호는 처음부터
      // 보이는 div 하나(labelEls), 다시 지나는 번호는 숨겨 둔 별도 div
      // 하나(ghostLabelEls)씩. 색·굵기 3단계 구분 없음(언제나 회색)
      this.labelEls = {};
      data.dots.forEach((d) => {
        const el = document.createElement("div");
        el.className = "draw-label draw-label--locked";
        el.style.fontSize = `${labelFontPx}px`;
        el.textContent = this.firstStepOfDot[d.id];
        this.el.labels.appendChild(el);
        this.labelEls[d.id] = el;
      });

      this.ghostLabelEls = {};
      Object.keys(this.ghostDotOf).forEach((label) => {
        const el = document.createElement("div");
        el.className = "draw-label draw-label--locked is-hidden";
        el.style.fontSize = `${labelFontPx}px`;
        el.textContent = label;
        this.el.labels.appendChild(el);
        this.ghostLabelEls[label] = el;
      });
    } else {
      // 한 점에 번호가 여러 개(다시 지나는 번호 포함)면 한 자리에 "3 · 8"
      // 처럼 모아 보여준다 -- 점마다 상자(labelBoxEls) 하나, 그 안에 단계
      // 번호마다 span(numSpanEls) 하나씩. 처음 쓰는 번호(각 상자의 첫
      // span)는 처음부터 보이고(5-1), 다시 지나는 번호(그 뒤 span들)는
      // 자리만 미리 차지해 둔 채 숨겨져 있다가(is-hidden) 바로 앞 단계가
      // 끝나면 서서히 나타난다(5-2) -- display:none이 아니라 opacity만
      // 바꾸는 이유는, 나타날 때 상자 너비가 바뀌어 자리가 흔들리면 안
      // 되기 때문(번호 자리는 한 번 정해지면 고정)
      this.occByDot = {};
      data.steps.forEach((step) => (this.occByDot[step.dotId] ||= []).push(step.n));

      this.labelBoxEls = {};
      this.numSpanEls = {};
      data.dots.forEach((d) => {
        const box = document.createElement("div");
        box.className = "draw-label";
        box.style.fontSize = `${labelFontPx}px`;
        (this.occByDot[d.id] || []).forEach((n, i) => {
          const span = document.createElement("span");
          span.className = "draw-label-num";
          if (i > 0) {
            span.textContent = ` · ${n}`;
            span.classList.add("is-hidden");
          } else {
            span.textContent = String(n);
          }
          box.appendChild(span);
          this.numSpanEls[n] = span;
        });
        this.el.labels.appendChild(box);
        this.labelBoxEls[d.id] = box;
      });

      // 번호 상자를 이미 DOM에 넣은 뒤에 자리를 계산한다 -- 다시 지나는
      // 번호까지 포함한 실제 상자 크기(너비)를 재야, 나중에 번호가
      // 나타나도 자리가 안 흔들리는 걸 보장할 수 있다
      this.dotLabelOffset = this.computeLabelLayout(data);

      // "3 · 8"처럼 번호가 여러 개 모인 자리는 숫자 하나보다 훨씬 넓을 수
      // 있어, fitStage()가 처음에 잡아 둔 여유보다 더 바깥까지 나갈 수
      // 있다 -- 실제로 정해진 자리들이 지금 여유를 넘는 만큼을 재서,
      // 모자라면 여유를 늘리고 그림 크기를 다시 계산한다(한 번만)
      const m = this._viewBoxMargin;
      let overflow = 0;
      Object.values(this.dotLabelOffset).forEach(({ rect }) => {
        overflow = Math.max(
          overflow,
          -m - (rect.cx - rect.hw),
          rect.cx + rect.hw - (data.width + m),
          -m - (rect.cy - rect.hh),
          rect.cy + rect.hh - (data.height + m)
        );
      });
      if (overflow > 0) {
        this.labelExtraMargin = overflow;
        this.fitStage();
      }
    }

    this.el.result.hidden = true;
    this.el.result.classList.remove("is-visible");
    this.el.position.textContent = `${this.index + 1} / ${this.keys.length}`;
    this.el.seeInBook.href = `read.html#read/${data.chapterStartPage}`;

    this.updateVisuals();
    if (this.debug) this.renderDebugOverlay(data);
    if (this.locked) {
      requestAnimationFrame(() => this.updateLabelPositions());
    } else {
      this.updateLabelPositions();
    }
  }

  /* data.steps를 n=1..끝까지 한 번 훑어서, 각 단계가 그 점을 "처음
     쓰는지, 다시 쓰는지"만 판단해 둔다. 번호는 반드시 단계 번호(n) 그대로
     쓴다 — 처음 쓰는 단계는 그 n을 그 점의 "원래 번호"로 삼아
     firstStepOfDot에 기록해 둔다(점의 내부 id가 아니라 이 값을 화면에
     보여줌). 다시 쓰는 단계는 그 자신의 n이 곧 번호이므로 따로 기록할 게
     없다(updateVisuals에서 step.n !== firstStepOfDot[step.dotId]로 바로
     판단) — 따로 번호를 매기는 카운터가 없어서, 다시 지나는 점이 어떤
     점의 첫 등장보다 먼저 나와도(흔한 일) 번호가 뒤바뀌지 않는다.
     data/drawings.json의 순서 자체는 바꾸지 않는다. */
  computeFirstStepOfDot(data) {
    this.firstStepOfDot = {}; // dotId -> 그 점을 처음 쓰는 단계의 n(=화면에 보일 원래 번호)
    const seen = new Set();
    data.steps.forEach((step) => {
      if (!seen.has(step.dotId)) {
        seen.add(step.dotId);
        this.firstStepOfDot[step.dotId] = step.n;
      }
    });
  }

  /* ---- 아래 두 메서드는 locked 그래픽(3·4번) 전용: 기준 커밋
     (5f6b4ed)의 번호 스케줄·자리 계산을 그대로 옮겨 온 것으로, 이번
     작업에서 다시 바꾸지 않는다 ---- */

  /* data.steps를 n=1..끝까지 한 번 훑어서, 각 단계가 그 점을 "처음
     쓰는지, 다시 쓰는지"만 판단해 둔다. 번호는 반드시 단계 번호(n) 그대로
     쓴다 — 처음 쓰는 단계는 그 n을 그 점의 "원래 번호"로 삼아
     firstStepOfDot에 기록해 두고(점의 내부 id가 아니라 이 값을 화면에
     보여줌), 다시 쓰는 단계는 n 자신을 번호로 ghostOf[n]에 기록한다. 둘 다
     "그 단계의 n 그대로"이므로 따로 번호를 매기는 카운터가 없다 — 다시
     지나는 점이 어떤 점의 첫 등장보다 먼저 나오면(흔한 일), 그 점의 원래
     번호(=더 뒤의 n)가 작아 보이는 혼란이 생기지 않는다.
     data/drawings.json의 순서 자체는 바꾸지 않는다. */
  computeGhostScheduleLocked(data) {
    this.ghostOf = {}; // 단계 번호(n) -> {dotId, label} (label은 항상 n)
    this.ghostLabelsByDot = {}; // dotId -> [label, ...] (순서대로)
    this.ghostDotOf = {}; // label -> dotId
    this.firstStepOfDot = {}; // dotId -> 그 점을 처음 쓰는 단계의 n(=화면에 보일 원래 번호)
    const seen = new Set();
    data.steps.forEach((step) => {
      const id = step.dotId;
      if (seen.has(id)) {
        const label = step.n;
        this.ghostOf[step.n] = { dotId: id, label };
        (this.ghostLabelsByDot[id] ||= []).push(label);
        this.ghostDotOf[label] = id;
      } else {
        seen.add(id);
        this.firstStepOfDot[id] = step.n;
      }
    });
  }

  /* 점 n에서 이웃한 점들의 반대 방향으로 번호를 놓아, 선과 안 겹치게 함.
     한 점을 두 번째 이상 지나는 자리가 있으면, 그 점의 원래 번호 위치는
     그대로 두고(기존 계산과 동일) 추가 번호들은 그 자리·주변 선과 겹치지
     않는 또 다른 빈 방향에 순서대로 배정한다. */
  computeLabelOffsetsLocked(data) {
    const adjacency = {};
    data.dots.forEach((d) => (adjacency[d.id] = []));
    let cur = null;
    data.steps.forEach((step) => {
      if (step.isStrokeStart) {
        cur = step.dotId;
        return;
      }
      adjacency[cur].push(step.dotId);
      adjacency[step.dotId].push(cur);
      cur = step.dotId;
    });

    // 후보 방향마다 "이 방향으로 번호를 놓으면 얼마나 나쁜가"를 매겨, 가장
    // 덜 나쁜 쪽을 고른다. 가까운 것(선의 이웃 점, 다른 점, 이미 놓인 번호)
    // 쪽을 향할수록, 그리고 가까울수록 더 나쁘게 계산 -- 선뿐 아니라 바로
    // 옆에 있는 다른 점의 번호와도 겹치지 않게 하기 위함
    const ANGLE_STEPS = 32;
    const badnessOf = (dx, dy, entries) => {
      let total = 0;
      entries.forEach((e) => {
        const cos = Math.max(0, dx * e.dx + dy * e.dy);
        total += e.weight * cos * cos * cos * cos;
      });
      return total;
    };
    const pickOpenDirection = (entries) => {
      let best = null;
      for (let i = 0; i < ANGLE_STEPS; i++) {
        const a = (i / ANGLE_STEPS) * Math.PI * 2;
        const dx = Math.cos(a),
          dy = Math.sin(a);
        const badness = badnessOf(dx, dy, entries);
        if (best === null || badness < best.badness) best = { dx, dy, badness };
      }
      return best || { dx: 1, dy: -1 };
    };

    const offsets = {};
    data.dots.forEach((d) => {
      // 원래 번호 자리: 기존과 똑같이, 이웃들의 반대 방향을 모두 더한 쪽
      // 선이 뻗어나간 이웃 점 쪽(멀어도 선은 바로 옆을 지나가므로 고정
      // 가중치)과, 이 점과 가까운 다른 모든 점 쪽(가까울수록 훨씬 더
      // 나쁨 -- 그 점의 번호와 겹치지 않도록)을 모두 "나쁜 방향"으로 보고,
      // 가장 덜 나쁜 방향에 번호를 놓는다 -- 원래 번호도, 두 번째 이상
      // 지나는 자리의 추가 번호도 전부 같은 방식
      const entries = [];
      adjacency[d.id].forEach((nn) => {
        const nd = this.dotsByN[nn];
        const dx = nd.x - d.x,
          dy = nd.y - d.y;
        const l = Math.hypot(dx, dy) || 1;
        entries.push({ dx: dx / l, dy: dy / l, weight: 14 });
      });
      data.dots.forEach((other) => {
        if (other.id === d.id) return;
        const dx = other.x - d.x,
          dy = other.y - d.y;
        const l = Math.hypot(dx, dy) || 1;
        entries.push({ dx: dx / l, dy: dy / l, weight: 30 / (l * l) });
      });

      const primary = pickOpenDirection(entries);
      offsets[d.id] = primary;
      entries.push({ dx: primary.dx, dy: primary.dy, weight: 50 });

      const ghosts = this.ghostLabelsByDot[d.id];
      if (!ghosts || !ghosts.length) return;
      ghosts.forEach((label) => {
        const g = pickOpenDirection(entries);
        offsets[label] = g;
        entries.push({ dx: g.dx, dy: g.dy, weight: 50 });
      });
    });
    return offsets;
  }

  /* 번호 자리를 점마다 하나씩(다시 지나는 번호까지 전부 한 상자 안에)
     정한다 -- 페이지를 열 때 한 번만 계산하고 그리는 동안 다시 계산하지
     않는다. 순서:
       1. 점 둘레 8방향(상하좌우 + 대각선 4개) 중에서 고르되, 가까이
          붙은 두 줄(가로 또는 세로)의 일부라면 그 줄이 어느 쪽인지로
          방향을 먼저 정해 둔다(아래 forcedDir).
       2. 각 방향에서 점 중심~상자까지 "점 반지름 + 4px + 상자가
          그 방향으로 반쯤 걸리는 만큼"을 띄우고, 다른 점·모든 선(이미
          그린 것과 앞으로 그릴 것 모두)·이미 자리를 정한 다른 상자와
          실제로 4px 이상 떨어지는 방향을 찾는다.
       3. 8방향이 모두 막히면 거리(위 4px였던 값)를 2px씩 늘려 다시
          찾는다. */
  computeLabelLayout(data) {
    const wrapRect = this.el.wrap.getBoundingClientRect();
    const scale = wrapRect.width / data.width; // 화면 px -> 데이터 단위 배율
    const toUnits = (px) => px / scale;

    // 모든 선(원본 edges + preDrawnLines)을 점 목록으로 미리 풀어 둔다 --
    // 직선도 끝점 둘만으로는 중간을 놓칠 수 있어 여러 점으로 쪼갠다
    const lineToPoints = (x1, y1, x2, y2, n = 10) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
      }
      return pts;
    };
    const curveToPoints = (d) => {
      const nums = d.match(/-?\d+\.?\d*/g).map(Number);
      const pts = [];
      for (let i = 0; i < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      return pts;
    };
    const edgePoints = [];
    data.edges.forEach((e) => {
      const a = this.dotsByN[e.from], b = this.dotsByN[e.to];
      edgePoints.push(e.type === "line" ? lineToPoints(a.x, a.y, b.x, b.y) : curveToPoints(e.d));
    });
    (data.preDrawnLines || []).forEach((pl) => {
      edgePoints.push(pl.type === "line" ? lineToPoints(pl.x1, pl.y1, pl.x2, pl.y2) : curveToPoints(pl.d));
    });

    const pointRectDist = (px, py, rect) => {
      const cx = Math.max(rect.cx - rect.hw, Math.min(px, rect.cx + rect.hw));
      const cy = Math.max(rect.cy - rect.hh, Math.min(py, rect.cy + rect.hh));
      return Math.hypot(px - cx, py - cy);
    };
    const rectRectDist = (a, b) => {
      const dx = Math.max(0, Math.max(a.cx - a.hw, b.cx - b.hw) - Math.min(a.cx + a.hw, b.cx + b.hw));
      const dy = Math.max(0, Math.max(a.cy - a.hh, b.cy - b.hh) - Math.min(a.cy + a.hh, b.cy + b.hh));
      return Math.hypot(dx, dy);
    };

    // 가까이 붙은 두 줄(가로/세로) 찾기 -- 2번 그래픽 아래쪽 가로선 두
    // 줄처럼, 윗줄은 위로/아랫줄은 아래로(세로줄도 같은 방식으로 왼/오)
    const ROW_EPS = data.dotRadius * 2.5;
    const ROW_GAP_MAX = data.dotRadius * 15;
    const forcedDir = {};
    data.dots.forEach((d) => {
      const rowMates = data.dots.some((e) => e.id !== d.id && Math.abs(e.y - d.y) < ROW_EPS && Math.abs(e.x - d.x) > ROW_EPS);
      if (rowMates) {
        const otherRow = data.dots.find((f) => {
          const dy = Math.abs(f.y - d.y);
          return f.id !== d.id && dy >= ROW_EPS && dy <= ROW_GAP_MAX;
        });
        if (otherRow) {
          forcedDir[d.id] = otherRow.y > d.y ? { dx: 0, dy: -1 } : { dx: 0, dy: 1 };
          return;
        }
      }
      const colMates = data.dots.some((e) => e.id !== d.id && Math.abs(e.x - d.x) < ROW_EPS && Math.abs(e.y - d.y) > ROW_EPS);
      if (colMates) {
        const otherCol = data.dots.find((f) => {
          const dx = Math.abs(f.x - d.x);
          return f.id !== d.id && dx >= ROW_EPS && dx <= ROW_GAP_MAX;
        });
        if (otherCol) forcedDir[d.id] = otherCol.x > d.x ? { dx: -1, dy: 0 } : { dx: 1, dy: 0 };
      }
    });

    const DIRS = [
      { dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
      { dx: 0.7071, dy: -0.7071 }, { dx: 0.7071, dy: 0.7071 },
      { dx: -0.7071, dy: -0.7071 }, { dx: -0.7071, dy: 0.7071 },
    ];

    const collides = (rect, selfId, gap) => {
      for (const other of data.dots) {
        if (other.id === selfId) continue;
        if (pointRectDist(other.x, other.y, rect) < data.dotRadius + gap) return true;
      }
      const lineClear = data.strokeWidth / 2 + gap;
      for (const pts of edgePoints) {
        for (const p of pts) {
          if (pointRectDist(p[0], p[1], rect) < lineClear) return true;
        }
      }
      for (const r of placedRects) {
        if (rectRectDist(rect, r) < gap) return true;
      }
      return false;
    };

    const placedRects = [];
    const offsets = {};
    data.dots.forEach((d) => {
      const box = this.labelBoxEls[d.id];
      const boxRect = box.getBoundingClientRect();
      const hw = toUnits(boxRect.width) / 2;
      const hh = toUnits(boxRect.height) / 2;
      const candidateDirs = forcedDir[d.id] ? [forcedDir[d.id]] : DIRS;

      let found = null;
      let gap = toUnits(4);
      for (let iter = 0; iter < 40 && !found; iter++) {
        for (const dir of candidateDirs) {
          const halfExtent = 1 / Math.max(Math.abs(dir.dx) / hw, Math.abs(dir.dy) / hh);
          const dist = data.dotRadius + gap + halfExtent;
          const rect = { cx: d.x + dir.dx * dist, cy: d.y + dir.dy * dist, hw, hh };
          if (collides(rect, d.id, gap)) continue;
          found = { dx: dir.dx, dy: dir.dy, dist, rect };
          break;
        }
        if (!found) gap += toUnits(2);
      }
      if (!found) {
        // 안전장치: 이론상 40번 다 막히는 경우는 거의 없음 -- 그래도
        // 막히면 첫 후보 방향을 그대로 씀(화면이 비는 것보다는 나음)
        const dir = candidateDirs[0];
        const halfExtent = 1 / Math.max(Math.abs(dir.dx) / hw, Math.abs(dir.dy) / hh);
        const dist = data.dotRadius + gap + halfExtent;
        found = { dx: dir.dx, dy: dir.dy, dist, rect: { cx: d.x + dir.dx * dist, cy: d.y + dir.dy * dist, hw, hh } };
      }
      offsets[d.id] = found;
      placedRects.push(found.rect);
    });
    return offsets;
  }

  screenToSvg(clientX, clientY) {
    const pt = this.el.svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    return pt.matrixTransform(this.el.svg.getScreenCTM().inverse());
  }

  svgToScreen(x, y) {
    const pt = this.el.svg.createSVGPoint();
    pt.x = x;
    pt.y = y;
    return pt.matrixTransform(this.el.svg.getScreenCTM());
  }

  updateLabelPositions() {
    if (!this.dotsByN) return;
    // .draw-labels는 .draw-svg-wrap 기준으로 절대 위치(position:absolute;
    // inset:0)라, 기준점도 stage가 아니라 wrap의 사각형이어야 함
    const wrapRect = this.el.wrap.getBoundingClientRect();
    if (this.locked) {
      // locked 그래픽: 기준 커밋 그대로 -- 점마다 고정 거리(LABEL_DIST_PX)
      const place = (dotN, labelKey, el) => {
        if (!el) return;
        const d = this.dotsByN[dotN];
        const screenPt = this.svgToScreen(d.x, d.y);
        const off = this.adjacencyOffsets[labelKey];
        const dist = this.LABEL_DIST_PX * this.displayScale;
        el.style.left = `${screenPt.x - wrapRect.left + off.dx * dist}px`;
        el.style.top = `${screenPt.y - wrapRect.top + off.dy * dist}px`;
      };
      Object.keys(this.dotsByN).forEach((n) => place(n, n, this.labelEls[n]));
      Object.keys(this.ghostDotOf || {}).forEach((label) =>
        place(this.ghostDotOf[label], label, this.ghostLabelEls[label])
      );
      return;
    }
    if (!this.dotLabelOffset) return;
    // 자리 방향·거리(dotLabelOffset)는 데이터 단위로 한 번만 계산해 둔
    // 값이라, 화면 크기가 바뀌어도(resize) svgToScreen이 알아서 새
    // 배율로 옮겨줌
    Object.keys(this.labelBoxEls).forEach((dotId) => {
      const d = this.dotsByN[dotId];
      const off = this.dotLabelOffset[dotId];
      const screenPt = this.svgToScreen(d.x + off.dx * off.dist, d.y + off.dy * off.dist);
      const box = this.labelBoxEls[dotId];
      box.style.left = `${screenPt.x - wrapRect.left}px`;
      box.style.top = `${screenPt.y - wrapRect.top}px`;
    });
  }

  /* 점 n이 눌/닿은 점인지: 범위(반지름 HIT_RADIUS_PX) 안에 있어야 할 뿐
     아니라, 그 위치에서 "가장 가까운 점"이 실제로 n이어야 한다 -- 가까이
     붙은 두 점(홈의 두 점 등)의 잡는 범위가 겹칠 때, 더 가까운 쪽이
     이긴다 */
  hitTestDot(clientX, clientY, n) {
    const d = this.dotsByN[n];
    if (!d) return false;
    const screenPt = this.svgToScreen(d.x, d.y);
    const dist = Math.hypot(screenPt.x - clientX, screenPt.y - clientY);
    if (dist > this.HIT_RADIUS_PX) return false;
    for (const otherN of Object.keys(this.dotsByN)) {
      if (Number(otherN) === n) continue;
      const od = this.dotsByN[otherN];
      const op = this.svgToScreen(od.x, od.y);
      const odist = Math.hypot(op.x - clientX, op.y - clientY);
      if (odist < dist) return false;
    }
    return true;
  }

  /* 다음 차례 단계 = steps[completedStep] (완료한 단계 수 그대로 다음
     단계의 배열 인덱스가 됨). 이 값 하나가 다음 차례 점 표시·번호 드러남
     판단의 유일한 기준이다. */
  nextStep() {
    return this.steps[this.completedStep] || null;
  }

  /* 다음 차례 점 강조와, locked 여부에 따라 다른 번호 표시 방식을
     completedStep 하나에서 계산한다 — 서로 다른 값을 따로 들고 다니다
     어긋나는 일이 생길 수 없다.
       - locked 그래픽(3·4번, 기준 커밋 그대로): 다시 지나는 번호 k는
         "바로 앞 단계(k-1)가 끝났으면" 보이기 시작한다(completedStep
         >= k-1). 색·굵기 구분 없음.
       - 그 외(1·2번): 번호 세 가지 상태(다음/남음/이음) — k가 다시 쓰는
         단계면 completedStep >= k-1이어야 보이기 시작(그 전엔 숨김, 자리만
         차지); k === completedStep+1(다음 차례)이면 검정+한 단계 굵게, 단
         하나; k <= completedStep(이미 이음)이면 25%로 연하게; 그 외(아직
         먼, 처음 쓰는 번호)는 지금의 회색 그대로. */
  updateVisuals() {
    Object.values(this.dotEls).forEach((el) => el.classList.remove("is-next"));
    const ns = this.nextStep();
    if (ns && this.dotEls[ns.dotId]) this.dotEls[ns.dotId].classList.add("is-next");

    if (this.locked) {
      Object.keys(this.ghostOf).forEach((nStr) => {
        const n = Number(nStr);
        if (this.completedStep < n - 1) return;
        const { label } = this.ghostOf[n];
        const el = this.ghostLabelEls[label];
        if (el) el.classList.remove("is-hidden");
      });
      if (this.debug) this.updateDebugHud();
      return;
    }

    this.steps.forEach((step) => {
      const span = this.numSpanEls[step.n];
      if (!span) return;
      const isGhost = step.n !== this.firstStepOfDot[step.dotId];
      if (isGhost && this.completedStep < step.n - 1) {
        span.classList.add("is-hidden");
        span.classList.remove("is-next", "is-done");
        return;
      }
      span.classList.remove("is-hidden");
      if (step.n === this.completedStep + 1) {
        span.classList.add("is-next");
        span.classList.remove("is-done");
      } else if (step.n <= this.completedStep) {
        span.classList.add("is-done");
        span.classList.remove("is-next");
      } else {
        span.classList.remove("is-next", "is-done");
      }
    });

    if (this.debug) this.updateDebugHud();
  }

  drawEdge(edgeId, fromId, toId) {
    const edge = this.edgesById[edgeId];
    const a = this.dotsByN[fromId];
    const b = this.dotsByN[toId];
    let el;
    if (edge.type === "line") {
      el = document.createElementNS("http://www.w3.org/2000/svg", "line");
      el.setAttribute("x1", a.x);
      el.setAttribute("y1", a.y);
      el.setAttribute("x2", b.x);
      el.setAttribute("y2", b.y);
    } else {
      el = document.createElementNS("http://www.w3.org/2000/svg", "path");
      el.setAttribute("d", edge.d);
    }
    el.setAttribute("class", "draw-line--done");
    el.setAttribute("stroke-width", this.currentData().strokeWidth);
    this.doneGroup.appendChild(el);
  }

  updateTrackingLine(fromN, toPt) {
    const a = this.dotsByN[fromN];
    this.trackingPath.setAttribute("d", `M ${a.x} ${a.y} L ${toPt.x} ${toPt.y}`);
  }

  clearTrackingLine() {
    this.trackingPath.setAttribute("d", "");
  }

  finishDrawing() {
    this.completed = true;
    // 완성되면 '다음 차례' 표시(1.4배)도 사라져서 모든 점이 같은 크기가
    // 돼야 함(6) -- 마지막 단계를 끝낸 직후엔 updateVisuals()를 따로
    // 부르지 않으므로, 바로 앞서 강조됐던 점에 is-next가 그대로 남아있을
    // 수 있어 여기서 명시적으로 지운다
    Object.values(this.dotEls).forEach((el) => el.classList.remove("is-next"));
    // 완성 때 번호가 사라지는 속도(0.6s)는 다시 지나는 번호가 나타나는
    // 속도(0.3s)와 달라서 — 이 순간에만 is-finishing을 같이 붙인다
    const allLabels = this.locked
      ? [...Object.values(this.labelEls), ...Object.values(this.ghostLabelEls)]
      : Object.values(this.numSpanEls);
    allLabels.forEach((el) => el.classList.add("is-finishing", "is-hidden"));
    const data = this.currentData();
    setTimeout(() => {
      this.el.resultName.textContent = `${data.name} · ${data.year}`;
      this.el.result.hidden = false;
      requestAnimationFrame(() => this.el.result.classList.add("is-visible"));
    }, 900);
  }

  onPointerDown(e) {
    if (this.completed) return;
    const ns = this.nextStep();
    if (!ns) return;
    const freshStroke = ns.isStrokeStart;
    const target = freshStroke ? ns.dotId : this.activeDot;
    if (target == null || !this.hitTestDot(e.clientX, e.clientY, target)) return;
    this.isDragging = true;
    this.activeDot = target;
    if (freshStroke) {
      // 획의 첫 단계는 선이 없으니 그 자리에서 바로 완료 처리 -- 다음
      // 단계(이 획의 첫 선)가 곧바로 "다음 차례"가 된다
      this.completedStep++;
      this.updateVisuals();
    }
    try {
      this.el.svg.setPointerCapture(e.pointerId);
    } catch (err) {
      /* 일부 브라우저는 SVG에 포인터 캡처가 안 될 수 있음 — 무시하고 계속 */
    }
    e.preventDefault();
  }

  onPointerMove(e) {
    if (!this.isDragging) return;
    const ns = this.nextStep();
    // 다음 단계가 없거나(완성) 획의 첫 단계(= 손을 떼고 새로 눌러야 하는
    // 획 바뀜 지점)면, 끄는 동안 아무 일도 일어나지 않는다 — 원본에 없는
    // 선이므로(4-2)
    if (!ns || ns.isStrokeStart) {
      e.preventDefault();
      return;
    }
    const svgPt = this.screenToSvg(e.clientX, e.clientY);
    this.updateTrackingLine(this.activeDot, svgPt);
    if (this.hitTestDot(e.clientX, e.clientY, ns.dotId)) {
      this.drawEdge(ns.edgeId, this.activeDot, ns.dotId);
      this.activeDot = ns.dotId;
      this.completedStep++;
      if (this.completedStep >= this.steps.length) {
        this.clearTrackingLine();
        this.finishDrawing();
      } else {
        this.updateVisuals();
        // 바로 다음이 또 획의 첫 단계라면(이 획이 방금 끝남), 손을 안
        // 떼고 있어도 더 그려지지 않으니 따라오던 선을 바로 치운다
        const after = this.nextStep();
        if (after && after.isStrokeStart) this.clearTrackingLine();
      }
    }
    e.preventDefault();
  }

  onPointerUp() {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.clearTrackingLine();
  }

  redo() {
    this.render();
  }

  go(delta) {
    this.index = (this.index + delta + this.keys.length) % this.keys.length;
    this.render();
  }

  bindEvents() {
    this.el.svg.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    this.el.svg.addEventListener("pointermove", (e) => this.onPointerMove(e));
    this.el.svg.addEventListener("pointerup", () => this.onPointerUp());
    this.el.svg.addEventListener("pointercancel", () => this.onPointerUp());
    this.el.redo.addEventListener("click", () => this.redo());
    this.el.prev.addEventListener("click", () => this.go(-1));
    this.el.next.addEventListener("click", () => this.go(1));
  }

  /* ?debug=1일 때만: 숨겨진 번호까지 전부 드러내고, 선 id를 선 중간에
     작게 적고, 획마다 다른 색을 입힌다. 일반 화면에는 전혀 나타나지 않는다
     (debug 플래그가 꺼져 있으면 이 메서드 자체가 호출되지 않음). */
  renderDebugOverlay(data) {
    const palette = ["#c23b3b", "#2a6fdb", "#2f9e52", "#c98a0f", "#8a3fc9", "#1f1f1f"];
    let strokeIdx = -1;
    let prevDotId = null;
    data.steps.forEach((step) => {
      if (step.isStrokeStart) {
        strokeIdx++;
        prevDotId = step.dotId;
        return;
      }
      const edge = this.edgesById[step.edgeId];
      const a = this.dotsByN[prevDotId];
      const b = this.dotsByN[step.dotId];
      const mark = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      const color = palette[strokeIdx % palette.length];
      mark.setAttribute("r", data.dotRadius * 1.6);
      mark.setAttribute("fill", "none");
      mark.setAttribute("stroke", color);
      mark.setAttribute("stroke-width", data.strokeWidth);
      if (edge.type === "line") {
        mark.setAttribute("cx", (a.x + b.x) / 2);
        mark.setAttribute("cy", (a.y + b.y) / 2);
      } else {
        const nums = edge.d.match(/-?\d+\.?\d*/g).map(Number);
        const mid = Math.floor(nums.length / 4) * 2;
        mark.setAttribute("cx", nums[mid]);
        mark.setAttribute("cy", nums[mid + 1]);
      }
      this.doneGroup.appendChild(mark);
      const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
      txt.setAttribute("x", (a.x + b.x) / 2);
      txt.setAttribute("y", (a.y + b.y) / 2 - data.dotRadius * 2);
      txt.setAttribute("font-size", data.dotRadius * 2.2);
      txt.setAttribute("fill", color);
      txt.textContent = `${step.edgeId}`;
      this.doneGroup.appendChild(txt);
      prevDotId = step.dotId;
    });
    // 숨겨진 다시 지나는 번호도 전부 강제로 보이게(디버그 전용 클래스로,
    // 일반 .is-hidden 해제와는 구분)
    const ghostEls = this.locked ? Object.values(this.ghostLabelEls) : Object.values(this.numSpanEls);
    ghostEls.forEach((el) => el.classList.add("draw-label--debug-force"));
  }

  updateDebugHud() {
    const ns = this.nextStep();
    this.el.debugHud.textContent =
      `완료 ${this.completedStep} / ${this.steps.length}` +
      (ns ? ` · 다음 단계 n=${ns.n} 점=${ns.dotId}${ns.edgeId ? " edge=" + ns.edgeId : "(획 시작)"}` : " · 완성");
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  // 모든 화면이 공통으로 쓰는 책 메타(판형·쪽수·책등 두께 등) — 3D 책을
  // 그리기 전에 먼저 반영해야 하므로 initHomeBook() 보다 앞에 둔다
  let book = null;
  try {
    book = await Util.loadJSON("book.json");
    Util.applyBookMeta(book.meta);
  } catch (e) {
    console.error("[공통] data/book.json 을 불러오지 못했습니다:", e);
  }

  initInfoPage(book);

  // 정적 HTML에 그대로 박혀 있는 영문·숫자("PaTI", "2026" 등)도 감싼다 —
  // book-format-label 등 JS가 다시 쓰는 부분은 이미 감싸진 뒤라 건드리지 않음
  Util.autoWrapEnglish(document.querySelector(".site-info"));
  Util.autoWrapEnglish(document.querySelector(".home-caption"));
  Util.autoWrapEnglish(document.querySelector(".info-page__colophon"));

  initHomeBook();

  if (document.getElementById("read")) {
    try {
      if (!book) book = await Util.loadJSON("book.json");
      // 동적 import: 읽기 화면에서만 pdf.js·StPageFlip 을 받아오도록
      const [pdfjsLib, pageFlipLib] = await Promise.all([
        import("../lib/pdfjs/pdf.min.mjs"),
        import("../lib/pageflip/page-flip.module.js"),
      ]);
      pdfjsLib.GlobalWorkerOptions.workerSrc = "../lib/pdfjs/pdf.worker.min.mjs";
      window.__readScreen = new ReadScreen(book, pdfjsLib, pageFlipLib.PageFlip);
      await window.__readScreen.init();
    } catch (e) {
      console.error("[읽기] 초기화 실패:", e);
      const err = document.getElementById("pdfError");
      if (err) err.hidden = false;
    }
  }

  if (document.getElementById("objects")) {
    try {
      const data = await Util.loadJSON("objects.json");
      window.__objectsScreen = new ObjectsScreen(data);
    } catch (e) {
      document.getElementById("objects").innerHTML =
        '<p style="padding:40px;color:#888;">사물 정보를 불러오지 못했습니다. 로컬 서버(README 참고)로 열어주세요.</p>';
    }
  }

  if (document.getElementById("photos")) {
    try {
      const data = await Util.loadJSON("photos.json");
      window.__photosScreen = new PhotosScreen(data);
    } catch (e) {
      document.getElementById("photos").innerHTML =
        '<p style="padding:40px;color:#888;">사진 정보를 불러오지 못했습니다. 로컬 서버(README 참고)로 열어주세요.</p>';
    }
  }

  if (document.getElementById("slides")) {
    try {
      if (!book) book = await Util.loadJSON("book.json");
      const slidesData = await Util.loadJSON("slides.json");
      window.__slidesScreen = new SlidesScreen(book, slidesData);
    } catch (e) {
      console.error("[발표 자료] 초기화 실패:", e);
      document.getElementById("slides").innerHTML =
        '<p style="padding:40px;color:#888;">발표 자료를 불러오지 못했습니다. 로컬 서버(README 참고)로 열어주세요.</p>';
    }
  }

  if (document.getElementById("draw")) {
    try {
      if (!book) book = await Util.loadJSON("book.json");
      const drawingsData = await Util.loadJSON("drawings.json", DRAW_DATA_VERSION);
      window.__drawScreen = new DrawScreen(book, drawingsData);
    } catch (e) {
      console.error("[그리기] 초기화 실패:", e);
      document.getElementById("draw").innerHTML =
        '<p style="padding:40px;color:#888;">그리기 데이터를 불러오지 못했습니다. 로컬 서버(README 참고)로 열어주세요.</p>';
    }
  }
});
