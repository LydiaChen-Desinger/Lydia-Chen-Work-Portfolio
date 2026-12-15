document.addEventListener("DOMContentLoaded", () => {
  const orbitsSvg = document.getElementById("orbitsSvg");
  const planetNodes = document.querySelectorAll(".planet-node");
  const decoMoons = document.querySelectorAll(".deco-moon");
  const pageOverlay = document.getElementById("pageOverlay");
  const overlayPageLabel = document.getElementById("overlayPageLabel");
  const closeOverlayBtn = document.getElementById("closeOverlayBtn");
  const overlaySections = document.querySelectorAll(".overlay-section");

  let orbitRadii = [];

  // 1. 依據螢幕與中心圓實際尺寸動態繪製軌道（保證正圓且行星絕不進入中心圓內）
  function buildFullViewportOrbits() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w / 2;
    const cy = h / 2;

    const maxCornerDist = Math.hypot(cx, cy);

    // 直接讀取中心圓在當前螢幕下的實際半徑
    const coreEl = document.getElementById("centralCore");
    const coreRadius = coreEl ? coreEl.getBoundingClientRect().width / 2 : (w <= 768 ? 115 : 240);

    // 計算最外圈行星的安全半徑（保留螢幕短邊邊距，避免行星切出畫面外）
    const edgePadding = w <= 768 ? 26 : 56;
    const minInnerGap = w <= 768 ? 22 : 48; // 內圈軌道距離白色中心圓外緣的最小安全間距
    const maxSafeRadius = Math.max(coreRadius + minInnerGap + 80, Math.min(cx, cy) - edgePadding);

    // 將 5 條主行星軌道（index 0~4）平均分佈在中心圓外緣到安全邊界之間
    const startR = coreRadius + minInnerGap;
    const step = (maxSafeRadius - startR) / 4;

    orbitRadii = [
      startR,
      startR + step,
      startR + step * 2,
      startR + step * 3,
      startR + step * 4
    ];

    // 最外圍裝飾外圈半徑
    const lastMainOrbit = orbitRadii[orbitRadii.length - 1];
    const extraOuterRadii = [
      lastMainOrbit + 90,
      lastMainOrbit + 180,
      lastMainOrbit + 290,
      lastMainOrbit + 400,
      maxCornerDist
    ];

    const svgNS = "http://www.w3.org/2000/svg";
    orbitsSvg.innerHTML = "";
    orbitsSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);

    // 加粗十字基準軸線
    const hLine = document.createElementNS(svgNS, "line");
    hLine.setAttribute("x1", 0); hLine.setAttribute("y1", cy);
    hLine.setAttribute("x2", w); hLine.setAttribute("y2", cy);
    hLine.setAttribute("stroke", "rgba(255,255,255,0.09)");
    hLine.setAttribute("stroke-width", "1.5");
    orbitsSvg.appendChild(hLine);

    const vLine = document.createElementNS(svgNS, "line");
    vLine.setAttribute("x1", cx); vLine.setAttribute("y1", 0);
    vLine.setAttribute("x2", cx); vLine.setAttribute("y2", h);
    vLine.setAttribute("stroke", "rgba(255,255,255,0.09)");
    vLine.setAttribute("stroke-width", "1.5");
    orbitsSvg.appendChild(vLine);

    // 外擴同心圓漣漪波紋
    ["", "delay-1", "delay-2"].forEach((delayClass) => {
      const ripple = document.createElementNS(svgNS, "circle");
      ripple.setAttribute("cx", cx);
      ripple.setAttribute("cy", cy);
      ripple.setAttribute("r", maxCornerDist);
      ripple.setAttribute("class", `ripple-wave ${delayClass}`.trim());
      orbitsSvg.appendChild(ripple);
    });

    // 繪製 6 條加粗主導覽軌道（實線與虛線交錯，線寬 1.6px ~ 2.2px）
    orbitRadii.forEach((r, idx) => {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", cx);
      circle.setAttribute("cy", cy);
      circle.setAttribute("r", r);
      circle.setAttribute("fill", "none");
      circle.setAttribute("stroke", idx % 2 === 0 ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.32)");
      circle.setAttribute("stroke-width", idx === 2 ? "2.2" : "1.6"); // 第 3 條主星軌道略粗更有層次
      if (idx % 2 === 1) {
        circle.setAttribute("stroke-dasharray", "4 7");
      }
      orbitsSvg.appendChild(circle);
    });

    // 繪製延伸至螢幕邊緣的裝飾外圈
    extraOuterRadii.forEach((r, idx) => {
      const circle = document.createElementNS(svgNS, "circle");
      circle.setAttribute("cx", cx);
      circle.setAttribute("cy", cy);
      circle.setAttribute("r", r);
      circle.setAttribute("fill", "none");
      circle.setAttribute("stroke", "rgba(255,255,255,0.12)");
      circle.setAttribute("stroke-width", "1.5");
      if (idx % 2 === 0) {
        circle.setAttribute("stroke-dasharray", "3 9");
      }
      orbitsSvg.appendChild(circle);
    });
  }

  buildFullViewportOrbits();
  window.addEventListener("resize", buildFullViewportOrbits);

  // 2. 讓 6 顆行星沿著對應軌道公轉（Hover 時自動暫停）
  const planetsState = Array.from(planetNodes).map((node) => {
    let isHovered = false;
    const btn = node.querySelector(".planet-flip-btn");

    btn.addEventListener("mouseenter", () => { isHovered = true; });
    btn.addEventListener("mouseleave", () => { isHovered = false; });
    btn.addEventListener("focus", () => { isHovered = true; });
    btn.addEventListener("blur", () => { isHovered = false; });

    return {
      node,
      orbitIndex: parseInt(node.getAttribute("data-orbit-index"), 10),
      angle: parseFloat(node.getAttribute("data-angle")),
      speed: parseFloat(node.getAttribute("data-speed")),
      isHovered: () => isHovered
    };
  });

  // 裝飾用無字小衛星狀態
  const moonsState = Array.from(decoMoons).map((node) => ({
    node,
    orbitIndex: parseInt(node.getAttribute("data-orbit-index"), 10),
    angle: parseFloat(node.getAttribute("data-angle")),
    speed: parseFloat(node.getAttribute("data-speed"))
  }));

  function animateOrbits() {
    planetsState.forEach((p) => {
      if (!p.isHovered()) {
        p.angle = (p.angle + p.speed) % 360;
      }
      const r = orbitRadii[p.orbitIndex] || 240;
      const rad = (p.angle * Math.PI) / 180;
      const x = Math.cos(rad) * r;
      const y = Math.sin(rad) * r;

      p.node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });

    moonsState.forEach((m) => {
      m.angle = (m.angle + m.speed) % 360;
      const r = orbitRadii[m.orbitIndex] || 240;
      const rad = (m.angle * Math.PI) / 180;
      const x = Math.cos(rad) * r;
      const y = Math.sin(rad) * r;

      m.node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });

    requestAnimationFrame(animateOrbits);
  }

  requestAnimationFrame(animateOrbits);

  // 3. 點擊行星導覽 -> 開啟對應的完整淺色內頁視窗
  document.querySelectorAll(".planet-flip-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const sub = btn.querySelector(".p-sub").textContent;
      const title = btn.querySelector(".p-title").textContent;

      overlayPageLabel.textContent = `${sub} | ${title}`;

      overlaySections.forEach((sec) => {
        sec.classList.toggle("active", sec.id === targetId);
      });

      pageOverlay.classList.add("is-open");
      pageOverlay.setAttribute("aria-hidden", "false");
    });
  });
	
	// 右下角 HUD 快速數字索引與右上角 PDF 按鈕連動內頁視窗
  document.querySelectorAll(".hud-dot-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const title = btn.getAttribute("title");
      overlayPageLabel.textContent = title.replace(" ", " | ");

      overlaySections.forEach((sec) => {
        sec.classList.toggle("active", sec.id === targetId);
      });

      pageOverlay.classList.add("is-open");
      pageOverlay.setAttribute("aria-hidden", "false");
    });
  });

  const quickPdfBtn = document.getElementById("quickPdfBtn");
  if (quickPdfBtn) {
    quickPdfBtn.addEventListener("click", (e) => {
      e.preventDefault();
      overlayPageLabel.textContent = "05 | CONTACT & PDF";
      overlaySections.forEach((sec) => {
        sec.classList.toggle("active", sec.id === "page-contact");
      });
      pageOverlay.classList.add("is-open");
      pageOverlay.setAttribute("aria-hidden", "false");
    });
  }

 // 4. 關閉內頁視窗（優先關閉第二層作品單獨檔案，再關閉主選單抽屜）
  function closeOverlay() {
    pageOverlay.classList.remove("is-open");
    pageOverlay.setAttribute("aria-hidden", "true");
  }

  function closeCaseDrawer() {
    const caseModal = document.getElementById("caseModal");
    const vp = document.getElementById("cmVideoPlayer");
    const yt = document.getElementById("cmYoutubePlayer");
    if (vp) vp.pause();
    if (yt) yt.src = "";
    if (caseModal) {
      caseModal.classList.remove("is-open");
      caseModal.setAttribute("aria-hidden", "true");
    }
  }

  closeOverlayBtn.addEventListener("click", closeOverlay);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const caseModal = document.getElementById("caseModal");
      if (caseModal && caseModal.classList.contains("is-open")) {
        closeCaseDrawer();
        return;
      }
      if (pageOverlay.classList.contains("is-open")) {
        closeOverlay();
      }
    }
  });

  // 5. 允許內頁中的按鈕直接切換至其他檔案分頁
  window.switchOverlayPage = function (targetId, labelText) {
    overlayPageLabel.textContent = labelText;
    overlaySections.forEach((sec) => {
      sec.classList.toggle("active", sec.id === targetId);
    });
    const overlayBody = document.querySelector(".page-overlay-body");
    if (overlayBody) {
      overlayBody.scrollTop = 0;
    }
  };

  // 6. MAIN WORKS 分類篩選與第二層作品檔案抽屜
  const filterPills = document.querySelectorAll(".filter-pill");
  const workCards = document.querySelectorAll(".ew-card");

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      filterPills.forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");

      const filter = pill.getAttribute("data-filter");
      workCards.forEach((card) => {
        const cat = card.getAttribute("data-category");
        const match = filter === "all" || cat === filter;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  // 6 件精選代表作詳細資料
  const caseStudiesData = [
    {
      code: "CASE 01 | 網頁設計 & 前端開發",
      title: "設計事務所雙語官網改版與雙軌架構實作",
		heroImg: "image/work-01.jpg",      // 新增：主視覺大圖
  detailImgs: [
    "image/work-01-detail-1.jpg",         // 新增：細節圖 1
    "image/work-01-detail-2.jpg"          // 新增：細節圖 2
  ],
		detailLinks: [
        "https://lydiachen-desinger.github.io/Web-Design-V2-TW/", // 對應 detail-1 的網站路徑或網址
        "https://lydiachen-desinger.github.io/Web-Design-V1/"  // 對應 detail-2 的網站路徑或網址
      ],
      role: "網頁視覺設計、前端切版開發、動態節奏規劃",
      year: "2026",
      deliverables: "雙版本響應式網站 (RWD) / 中英雙語架構",
      context: "為成立二十餘年的設計工作室重新規劃線上門面，需在保留品牌專業沉穩底蘊的同時，注入符合當代審美的視覺節奏。針對不同使用情境與瀏覽習慣，提案並實作了兩種截然不同的架構方向：一套採大留白現代編輯風格，另一套則延續經典佈局並強化動態影音張力。",
      execution: "從資訊架構梳理、中英雙語切換邏輯到 HTML5 / CSS3 / JavaScript 切版全程獨立完成。在視覺細節上導入克制的微互動回饋，例如作品縮圖由灰階平滑過渡至全彩的懸停效果、流暢的頁面滾動節奏，以及針對桌機與行動裝置精準調校的 RWD 斷點，確保品牌識別在各種螢幕尺寸下都維持高度一致。（註：部分視覺為符合保密規範已進行品牌去識別化重組展示。）"
    },
    {
      code: "CASE 02 | 視覺系統 & 資訊圖表",
      title: "科技產品線向量 Icon 系統與數據視覺化",
		heroImg: "image/work-02.jpg",      // 新增：主視覺大圖
  detailImgs: [
    "image/work-02-detail-1.jpg",         // 新增：細節圖 1
    "image/work-02-detail-2.jpg"          // 新增：細節圖 2
  ],
      role: "向量圖示系統設計、資訊圖表視覺化",
      year: "2026",
      deliverables: "三系列向量 Icon 規範 (9款) / 產品數據圖表",
      context: "科技硬體產品線的規格與技術優勢往往較為生硬，若直接以純文字呈現，使用者很難在短時間內抓到重點。此專案需為網頁與型錄建立一套具備高度辨識度的視覺語言，在有限的版面空間內清楚傳達產品功能與長效耐用特性。",
      execution: "依據統一的幾何網格與線寬標準，繪製了三種視覺風格（含單色線框與雙色漸層）共九款向量 Icon，確保無論縮放至網頁小圖示或放大用於印刷品都能維持銳利清晰。數據圖表部分則透過明確的明度對比與去背透明層級設計，將複雜的產品數據轉化為直覺易讀的視覺圖表，大幅提升技術資訊的閱讀效率。"
    },
    {
      code: "CASE 03 | 數位行銷 & 主視覺",
      title: "高解析品牌網站 Hero Banner 視覺與構圖系統",
		heroImg: "image/work-03.jpg",      // 新增：主視覺大圖
  detailImgs: [
    "image/work-03-detail-1.jpg",         // 新增：細節圖 1
    "image/work-03-detail-2.jpg"          // 新增：細節圖 2
  ],
      role: "網頁主視覺設計、影像合成與排版構成",
      year: "2026",
      deliverables: "高解析度網站 Hero Banner 系列 (7款)",
      context: "針對科技產品的線上宣傳與官網首屏展示，需要一系列具備視覺衝擊力且資訊層級分明的寬幅主視覺 Banner。主要挑戰在於如何將硬體產品外觀、核心技術賣點與行動呼籲按鈕（CTA），妥善安置在極寬螢幕比例中而不顯得擁擠雜亂。",
      execution: "透過精準的網格分割與光影氛圍營造，為不同網頁定位設計了七組高解析主視覺。在構圖上刻意保留充足的文字安全區（Safe Zone）與視覺呼吸感，並運用色彩對比引導視線從產品主體自然流向標題與按鈕，確保在桌機寬螢幕與不同解析度裁切下都能精準傳達宣傳重點。（註：部分視覺為符合保密規範已進行品牌與硬體去識別化重組展示。）"
    },
    {
      code: "CASE 04 | 網頁輔助視覺系統",
      title: "模組化網頁背景圖素與雙版本視覺架構",
		heroImg: "image/work-04.jpg",      // 新增：主視覺大圖
  detailImgs: [
    "image/work-04-detail-1.jpg",         // 新增：細節圖 1
    "image/work-04-detail-2.jpg"          // 新增：細節圖 2
  ],
      role: "網頁輔助圖形設計、雙版本視覺系統規劃",
      year: "2026",
      deliverables: "模組化背景拼圖元件 (2組 / 雙版本共12款)",
      context: "一系列串聯各個內容區塊的網頁輔助背景圖。設計關鍵在於既要呼應科技領域的精密感與連線概念，又不能因為圖形過於搶眼而干擾前景文字的閱讀清晰度。",
      execution: "設計了兩組具備模組化拼貼邏輯的輔助背景圖素，並針對不同網頁區塊的底色明暗，同步規劃了「單獨圖片與拼圖版本（共十二款）」。運用低對比度的點線網格與微光層次，讓圖形自然融入頁面結構中，提升整體網頁精緻度與前端切版的彈性。"
    },
    {
      code: "CASE 05 | 商業平面 & 輔銷整合",
      title: "商業推廣 Flyer 雙面排版與行銷宣傳圖設計",
		heroImg: "image/work-05.jpg",      // 新增：主視覺大圖
  detailImgs: [
    "image/work-05-detail-1.jpg",         // 新增：細節圖 1
    "image/work-05-detail-2.jpg"          // 新增：細節圖 2
  ],
      role: "商業平面排版、行銷宣傳視覺設計",
      year: "2026",
      deliverables: "雙面商業宣傳單 (Flyer) / 輔助宣傳圖 (2款)",
      context: "配合科技產品的線下推廣與線上行銷需求，需將龐雜的產品特色、應用場景與聯絡資訊濃縮進雙面宣傳單（Flyer）與宣傳圖中，讓業務與行銷團隊在展會或線上溝通時能快速傳遞產品價值。",
      execution: "透過嚴謹的字級階梯與區塊留白重新梳理資訊動線，將正反兩面 Flyer 劃分為「視覺吸睛與核心賣點」及「規格整理與應用場景」兩大閱讀節奏。（註：部分視覺為符合保密規範已進行品牌與硬體去識別化重組展示。）"
    },
    {
      code: "CASE 06 | 品牌識別 & 包裝行銷",
      title: "在地石花菜品牌重塑與系列產品包裝設計",
		heroImg: "image/work-06.jpg",      // 新增：主視覺大圖
  detailImgs: [
    "image/work-06-detail-1.jpg",         // 新增：細節圖 1
    "image/work-06-detail-2.jpg"          // 新增：細節圖 2
  ],
      role: "市場行銷企劃、品牌識別設計、產品包裝結構與視覺",
      year: "2024",
      deliverables: "品牌識別系統 (CIS) / 系列產品包裝 / 行銷推廣視覺",
      context: "傳統在地石花菜農產多以散裝或簡易塑膠袋販售，缺乏清晰的產品區隔與現代消費者的品牌記憶點。本專案從前期市場調查與行銷策略切入，旨在打破傳統農特產的既定印象，透過系統化的品牌定位與包裝設計，提升產品在現代零售通路的競爭力與禮盒價值。",
      execution: "運用實地採訪當地漁民與海女建立形象，建立包含標準字、色彩規範與輔助圖形的完整識別系統；在包裝結構上兼顧陳列辨識度與資訊閱讀層級，並延伸規劃系列行銷推廣，展現從前端行銷分析到品牌視覺落地的完整整合能力。"
    }
  ];

  const caseModal = document.getElementById("caseModal");
  const cmCloseBtn = document.getElementById("cmCloseBtn");

  function renderDrawerImages(data) {
    const imageStage = document.getElementById("cmImageStage");
    const gallerySlots = document.querySelectorAll(".cd-gallery-item .photo-placeholder");

    // 1. 處理主視覺大圖
    if (data.heroImg) {
      imageStage.classList.add("has-image");
      imageStage.innerHTML = `<img src="${data.heroImg}" alt="${data.title}" class="fit-cover-img landscape-ratio" />`;
    } else {
      imageStage.classList.remove("has-image");
      imageStage.innerHTML = `
        <div class="ph-crosshair">+</div>
        <span class="ph-code">HERO VISUAL | 作品主視覺大圖位置</span>
        <span class="ph-tip">放入該專案最完整的主視覺 Mockup 或首頁全幅截圖</span>
      `;
    }

    // 2. 處理下方 2 張細節圖（支援選填 detailLinks 連至實作網站）
    gallerySlots.forEach((slot, i) => {
      const imgSrc = data.detailImgs && data.detailImgs[i];
      const linkUrl = data.detailLinks && data.detailLinks[i];
      const badgeText = (data.detailLinkTexts && data.detailLinkTexts[i]) || "● 前往詳細頁面 ↗";

      if (imgSrc) {
        slot.classList.add("has-image");
        if (linkUrl) {
          slot.innerHTML = `
            <a href="${linkUrl}" target="_blank" rel="noopener noreferrer" class="detail-site-link" aria-label="開啟版本 ${i + 1} 網站">
              <img src="${imgSrc}" alt="細節展示 ${i + 1}" class="fit-cover-img landscape-ratio" />
<span class="site-link-badge">${badgeText}</span>
            </a>
          `;
        } else {
          slot.innerHTML = `<img src="${imgSrc}" alt="細節展示 ${i + 1}" class="fit-cover-img landscape-ratio" />`;
        }
      } else {
        slot.classList.remove("has-image");
        slot.innerHTML = `
          <div class="ph-crosshair">+</div>
          <span class="ph-code">DETAIL FIGURE | 設計規範與元件拆解圖</span>
        `;
      }
    });
  }

  // 點擊 MAIN WORKS 卡片 -> 開啟作品詳細檔案（已合併重置影片與圖片渲染）
  workCards.forEach((card) => {
    card.addEventListener("click", () => {
      const idx = parseInt(card.getAttribute("data-case-id"), 10);
      const data = caseStudiesData[idx];
      if (!data) return;

      document.getElementById("cmCode").textContent = data.code;
      document.getElementById("cmTitle").textContent = data.title;
      document.getElementById("cmRole").textContent = data.role;
      document.getElementById("cmYear").textContent = data.year;
      document.getElementById("cmDeliverables").textContent = data.deliverables;
      document.getElementById("cmContext").textContent = data.context;
      document.getElementById("cmExecution").textContent = data.execution;

      if (cmCloseBtn) {
        cmCloseBtn.querySelector("span").textContent = "← BACK TO WORKS";
      }

      // 關閉影片播放器，切換回靜態主圖模式
      const videoStage = document.getElementById("cmVideoStage");
      const imageStage = document.getElementById("cmImageStage");
      const videoPlayer = document.getElementById("cmVideoPlayer");
      if (videoPlayer) videoPlayer.pause();
      if (videoStage) videoStage.style.display = "none";
      if (imageStage) imageStage.style.display = "flex";

      // 呼叫圖片渲染函式載入 heroImg 與 detailImgs
      renderDrawerImages(data);

      const drawerBody = caseModal.querySelector(".case-drawer-body");
      if (drawerBody) drawerBody.scrollTop = 0;

      caseModal.classList.add("is-open");
      caseModal.setAttribute("aria-hidden", "false");
    });
  });

  if (cmCloseBtn) {
    cmCloseBtn.addEventListener("click", closeCaseDrawer);
  }

// 7. PERSONAL WORKS 個人創作篩選、Hover 動畫預覽與單獨抽屜檔案開啟
  const personalFilterPills = document.querySelectorAll(".personal-filter-pill");
  const personalCards = document.querySelectorAll(".pw-card");

  personalFilterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      personalFilterPills.forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");

      const filter = pill.getAttribute("data-pfilter");
      personalCards.forEach((card) => {
        const cat = card.getAttribute("data-pcategory");
        const match = filter === "all" || cat === filter;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  // 滑鼠移入動畫卡片時自動預覽播放、移開暫停
  personalCards.forEach((card) => {
    const previewVid = card.querySelector(".hover-preview-video");
    if (previewVid) {
      card.addEventListener("mouseenter", () => {
        previewVid.play().catch(() => {});
      });
      card.addEventListener("mouseleave", () => {
        previewVid.pause();
      });
    }
  });

  // 個人創作詳細資料（含動畫作品的 videoSrc 欄位）
  const personalStudiesData = [
    {
      isVideo: true,
      youtubeId: "t-jLnm-V8og", // 例如 "dQw4w9WgXcQ"
      code: "PERSONAL 01 | 動態字體 & 音樂影像",
      title: "音樂節奏與動態文字歌詞實驗短片",
      heroImg: "",
      detailImgs: [
        "image/perwork-01-detail-1.png",
        "image/perwork-01-detail-2.png"
      ],
      role: "動態設計 (Motion Graphics)、字體編排與節奏剪輯",
      year: "2024",
      deliverables: "動態歌詞短片 (Kinetic Typography MV)",
      context: "嘗試將純粹的聽覺節奏轉化為具衝擊力的視覺語言。在沒有具體人物畫面的限制下，純粹以文字的結構、筆畫張力與進出場動態作為主角，探索字體如何隨著音樂鼓點與人聲情緒產生呼吸感。",
      execution: "拆解歌曲的拍點與情緒起伏，規劃畫面比例縮放、遮罩轉場與物理緩動曲線（Easing）。透過海洋曲線流動與精準的動態停頓，讓歌詞不僅清晰易讀，更成為推動視覺節奏的核心視覺元素。"
    },
    {
      isVideo: true,
      youtubeId: "aLUJROF7A_I",
      code: "PERSONAL 02 | 畢業製作 & 視覺敘事",
      title: "原創插畫動畫｜角色美術設定與分鏡敘事",
      heroImg: "",
      detailImgs: [
        "image/perwork-02-detail-1.jpg",
        "image/perwork-02-detail-2.jpg"
      ],
      detailLinks: [
        "",                            // 第一張留空字串，維持純圖片展示
        "https://drive.google.com/file/d/1sVfqwZ6MoUcSY5ANH4uMJiWbZ1PbiAzb/view?usp=sharing"   // 第二張填入要開啟的網址或相對路徑
      ],
      role: "故事企劃、角色與場景插畫、2D 動態製作",
      year: "2026",
      deliverables: "原創插畫動畫短片 / 美術設定集 (新一代設計展展出)",
      context: "畢業製作專題，結合多媒體動畫與視覺傳達的雙重訓練，希望創作一部具備溫潤手繪插畫質感、同時在畫面構圖與色彩氛圍上高度統一的原創動畫短片，並於新一代設計展公開展出。",
      execution: "從前期故事腳本、分鏡節奏規劃，到角色造型定調與多層次場景繪製皆與團隊一同創作。主要負責故事的完整與順暢性，並且監督與剪輯整體動畫的統一性，讓每一幀畫面單獨拆開都具備獨立插畫的完整性。"
    },
    {
      isVideo: false,
      code: "PERSONAL 03 | 競賽獲獎 & 圖案設計",
      title: "主題概念插畫海報與連續印花圖案系列",
      heroImg: "image/perwork-03-hero.jpg",
      detailImgs: [
        "image/perwork-03-detail-1.jpg", // 若你的檔名真的是 perwork-03，請改這裡；若原本就是 04 則改回 04
        "image/perwork-03-detail-2.jpg"
      ],
      role: "概念發想、插畫繪製、連續圖案構成與商品模擬",
      year: "2023 - 2024",
      deliverables: "藝術基因生物科技插畫海報 / 群馥盃連續圖案 Mockup",
      context: "收錄兩項全國設計競賽獲獎作品：其一為《藝術基因全面增幅》生物科技主題插畫海報，挑戰將抽象的生技科學概念轉化為大眾易於共鳴的視覺畫面；其二為《第三屆群馥盃圖案設計大賽》，專注於重複插畫與動物元素的連續圖案構成。",
      execution: "在插畫海報中運用大型文字與豐富的色彩層次建立畫面焦點；在連續圖案設計中則精準計算四方連續的接縫比例與疏密節奏，延伸製作商品 Mockup，驗證圖案在實際載體上的商業應用潛力。"
    },
    {
      isVideo: false,
      code: "PERSONAL 04 | 實體裝幀 & 編輯排版",
      title: "概念音樂專輯包裝與獨立插畫刊物設計",
      heroImg: "image/perwork-04-hero.jpg",
      detailImgs: [
        "image/perwork-04-detail-1.jpg",
        "image/perwork-04-detail-2.jpg"
      ],
      role: "編輯排版、插畫視覺創作、包裝結構與裝幀模擬",
      year: "2025",
      deliverables: "概念專輯包裝設計 Mockup / 獨立插畫刊物設計 Mockup",
      context: "在數位螢幕當道的時代，依然著迷於紙本印刷品的觸感與翻閱節奏。這組作品包含一張概念音樂專輯包裝設計與一本獨立插畫刊物，旨在探索圖像敘事、字體編排與實體載體結構之間的互動關係。",
      execution: "針對專輯包裝，根據音樂曲風定調主視覺色彩與歌詞本的摺頁展開動線；在插畫刊物中則建立清晰的網格系統（Grid System），在滿版跨頁插畫與留白文字頁之間取得平衡，營造宛如紙上展覽般的閱讀體驗。"
    }
  ];

  // 點擊個人創作卡片 -> 共用第二層抽屜檔案夾（自動切換影片或圖片模式）
  // 點擊個人創作卡片 -> 共用第二層抽屜檔案夾（自動切換影片或圖片模式）
  personalCards.forEach((card) => {
    card.addEventListener("click", () => {
      const idx = parseInt(card.getAttribute("data-personal-id"), 10);
      const data = personalStudiesData[idx];
      if (!data) return;

      document.getElementById("cmCode").textContent = data.code;
      document.getElementById("cmTitle").textContent = data.title;
      document.getElementById("cmRole").textContent = data.role;
      document.getElementById("cmYear").textContent = data.year;
      document.getElementById("cmDeliverables").textContent = data.deliverables;
      document.getElementById("cmContext").textContent = data.context;
      document.getElementById("cmExecution").textContent = data.execution;

      if (cmCloseBtn) {
        cmCloseBtn.querySelector("span").textContent = "← BACK TO PERSONAL";
      }

      const videoStage = document.getElementById("cmVideoStage");
      const imageStage = document.getElementById("cmImageStage");
      const videoPlayer = document.getElementById("cmVideoPlayer");
      const youtubePlayer = document.getElementById("cmYoutubePlayer");
      const videoPlaceholder = document.getElementById("cmVideoPlaceholder");

      renderDrawerImages(data);

      if (data.isVideo) {
        videoStage.style.display = "block";
        imageStage.style.display = "none";

        if (data.youtubeId && youtubePlayer) {
          youtubePlayer.src = `https://www.youtube.com/embed/${data.youtubeId}?rel=0`;
          youtubePlayer.style.display = "block";
          if (videoPlayer) {
            videoPlayer.pause();
            videoPlayer.style.display = "none";
          }
          videoPlaceholder.style.display = "none";
        } else if (data.videoSrc) {
          if (youtubePlayer) {
            youtubePlayer.src = "";
            youtubePlayer.style.display = "none";
          }
          videoPlayer.src = data.videoSrc;
          videoPlayer.style.display = "block";
          videoPlaceholder.style.display = "none";
        } else {
          if (youtubePlayer) {
            youtubePlayer.src = "";
            youtubePlayer.style.display = "none";
          }
          videoPlayer.pause();
          videoPlayer.style.display = "none";
          videoPlaceholder.style.display = "flex";
        }
      } else {
        if (videoPlayer) videoPlayer.pause();
        if (youtubePlayer) youtubePlayer.src = "";
        videoStage.style.display = "none";
        imageStage.style.display = "flex";
      }

      const drawerBody = caseModal.querySelector(".case-drawer-body");
      if (drawerBody) drawerBody.scrollTop = 0;

      caseModal.classList.add("is-open");
      caseModal.setAttribute("aria-hidden", "false");
    });
  });

  // 確保從 MAIN WORKS 點擊時恢復圖片模式與 BACK TO WORKS 文字
  workCards.forEach((card) => {
    card.addEventListener("click", () => {
      if (cmCloseBtn) {
        cmCloseBtn.querySelector("span").textContent = "← BACK TO WORKS";
      }
      const videoStage = document.getElementById("cmVideoStage");
      const imageStage = document.getElementById("cmImageStage");
      const videoPlayer = document.getElementById("cmVideoPlayer");
      if (videoPlayer) videoPlayer.pause();
      if (videoStage) videoStage.style.display = "none";
      if (imageStage) imageStage.style.display = "flex";
    });
  });

// 8. CONTACT 頁面一鍵複製 Email 互動
  const copyEmailBtn = document.getElementById("copyEmailBtn");
  const copyBtnLabel = document.getElementById("copyBtnLabel");
  const contactEmailText = document.getElementById("contactEmailText");

  if (copyEmailBtn && contactEmailText) {
    copyEmailBtn.addEventListener("click", () => {
      const email = contactEmailText.textContent.trim();
      navigator.clipboard.writeText(email).then(() => {
        copyBtnLabel.textContent = "已複製信箱 ✓";
        setTimeout(() => {
          copyBtnLabel.textContent = "複製信箱地址";
        }, 2200);
      });
    });
  }
});