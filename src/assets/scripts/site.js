(() => {
  const gallery = document.querySelector("[data-project-gallery]");
  const lightbox = document.querySelector("[data-project-lightbox]");
  if (!gallery || !lightbox) return;

  const items = [...gallery.querySelectorAll("[data-gallery-index]")].map((button) => ({
    title: button.dataset.title || "",
    description: button.dataset.description || "",
    link: button.dataset.link || "",
    image: button.dataset.image || "",
    alt: button.querySelector("img")?.alt || ""
  }));

  const image = lightbox.querySelector("[data-lightbox-image]");
  const title = lightbox.querySelector("[data-lightbox-title]");
  const description = lightbox.querySelector("[data-lightbox-description]");
  const count = lightbox.querySelector("[data-lightbox-count]");
  const link = lightbox.querySelector("[data-lightbox-link]");
  const close = lightbox.querySelector("[data-lightbox-close]");
  const previous = lightbox.querySelector("[data-lightbox-prev]");
  const next = lightbox.querySelector("[data-lightbox-next]");
  let current = 0;

  const render = () => {
    const item = items[current];
    image.src = item.image;
    image.alt = item.alt;
    title.textContent = item.title;
    count.textContent = `${current + 1} / ${items.length}`;
    description.innerHTML = "";
    item.description.split(/\n{2,}/).filter(Boolean).forEach((paragraph) => {
      const p = document.createElement("p");
      p.textContent = paragraph.replace(/\s*\n\s*/g, " ").trim();
      description.append(p);
    });
    if (item.link) {
      link.hidden = false;
      link.href = item.link;
    } else {
      link.hidden = true;
      link.removeAttribute("href");
    }
  };

  const open = (index) => {
    current = index;
    render();
    lightbox.hidden = false;
    document.body.classList.add("has-lightbox");
    close.focus();
  };

  const closeLightbox = () => {
    lightbox.hidden = true;
    document.body.classList.remove("has-lightbox");
    gallery.querySelector(`[data-gallery-index="${current}"]`)?.focus();
  };

  const move = (direction) => {
    current = (current + direction + items.length) % items.length;
    render();
  };

  gallery.addEventListener("click", (event) => {
    const button = event.target.closest("[data-gallery-index]");
    if (!button) return;
    open(Number(button.dataset.galleryIndex));
  });

  close.addEventListener("click", closeLightbox);
  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (event) => {
    if (lightbox.hidden) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") move(-1);
    if (event.key === "ArrowRight") move(1);
  });
})();

(() => {
  const carousel = document.querySelector("[data-testimonials]");
  if (!carousel) return;

  const slides = [...carousel.querySelectorAll("[data-testimonial-slide]")];
  const dots = [...carousel.querySelectorAll("[data-testimonial-dot]")];
  const previous = carousel.querySelector("[data-testimonial-prev]");
  const next = carousel.querySelector("[data-testimonial-next]");
  let current = 0;

  const show = (index) => {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      slide.hidden = slideIndex !== current;
    });
    dots.forEach((dot, dotIndex) => {
      if (dotIndex === current) {
        dot.setAttribute("aria-current", "true");
      } else {
        dot.removeAttribute("aria-current");
      }
    });
  };

  dots.forEach((dot) => {
    dot.addEventListener("click", () => show(Number(dot.dataset.testimonialDot)));
  });
  previous?.addEventListener("click", () => show(current - 1));
  next?.addEventListener("click", () => show(current + 1));
})();
