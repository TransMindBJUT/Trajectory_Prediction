document.addEventListener("DOMContentLoaded", () => {
  // Independent per-block dataset switchers (nuScenes Public vs BJHAD Intersection)
  document.querySelectorAll(".dual-block").forEach((block) => {
    const btns = block.querySelectorAll(".mini-tab-btn");
    const panes = block.querySelectorAll(".dual-pane");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-target");
        btns.forEach((b) => b.classList.toggle("active", b === btn));
        panes.forEach((p) => p.classList.toggle("active", p.id === targetId));
      });
    });
  });

  // Smooth scroll-reveal animation
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("is-visible");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.06 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  // One-click BibTeX copy
  const copyBtn = document.getElementById("copy-bibtex-btn");
  const bibtexEl = document.getElementById("bibtex-code");
  if (copyBtn && bibtexEl) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(bibtexEl.textContent.trim());
        copyBtn.innerHTML = '<i class="fas fa-check"></i><span>Copied!</span>';
        setTimeout(() => {
          copyBtn.innerHTML = '<i class="far fa-copy"></i><span>Copy BibTeX</span>';
        }, 1800);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(bibtexEl);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
  }

  // Click-to-zoom Lightbox
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbCap = document.getElementById("lightbox-caption");
  const lbClose = document.getElementById("lightbox-close");

  document.querySelectorAll(".media-card img").forEach((img) => {
    img.addEventListener("click", () => {
      lbImg.src = img.src;
      lbImg.alt = img.alt;
      const cap = img.closest(".media-card")?.querySelector(".caption");
      lbCap.textContent = cap ? cap.textContent.trim() : img.alt;
      lightbox.classList.add("open");
      document.body.style.overflow = "hidden";
    });
  });

  const closeLightbox = () => {
    lightbox.classList.remove("open");
    document.body.style.overflow = "";
  };
  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox.classList.contains("open")) closeLightbox();
  });
});
