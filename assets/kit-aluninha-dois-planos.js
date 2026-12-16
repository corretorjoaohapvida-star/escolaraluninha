"use strict";
(() => {
  const config = window.OFERTA_CONFIG || {};
  const plans = {checkoutTabuada:{plan:"tabuada",value:10},checkoutKitCompleto:{plan:"kitCompleto",value:19.9}};
  function destination(key) {
    const raw = typeof config[key] === "string" ? config[key].trim() : "";
    if (!raw) return null;
    try {const u = new URL(raw);return u.protocol === "https:" && !u.username && !u.password ? u.href : null;} catch {return null;}
  }
  const emit = (name, data) => {
    window.dispatchEvent(new CustomEvent("lina:offer-event",{detail:{name,...data}}));
    if (typeof window.fbq === "function") window.fbq("trackCustom",name,{...data,revision:"aluninha-dois-planos-v1"});
  };
  document.querySelectorAll("[data-destino]").forEach(a => {
    const url = destination(a.dataset.destino);
    if (url) {a.href = url;a.removeAttribute("aria-disabled");}
    a.addEventListener("click",e => {
      if (!destination(a.dataset.destino)) {e.preventDefault();return;}
      const plan = plans[a.dataset.destino];
      if (plan) emit("CheckoutSelected",{...plan,currency:"BRL"});
    });
  });
  const stickyBuy = document.querySelector(".sticky-buy");
  const income = document.getElementById("renda-com-papelaria");
  if (stickyBuy && income) {
    function updateStickyBuy() {
      stickyBuy.hidden = income.getBoundingClientRect().bottom > 0;
    }
    window.addEventListener("scroll", updateStickyBuy, { passive: true });
    window.addEventListener("resize", updateStickyBuy);
    window.addEventListener("pageshow", updateStickyBuy);
    updateStickyBuy();
  }
  const offer = document.getElementById("oferta");
  if (offer && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {emit("OfferSectionViewed",{});observer.disconnect();}
    },{threshold:0.15});
    observer.observe(offer);
  }
})();
