document.addEventListener("click", onActivate, true);
document.addEventListener("auxclick", onActivate, true);
document.addEventListener("submit", onSubmit);

function onActivate(event) {
  if (event.type === "click" && event.button !== 0) return;
  if (event.type === "auxclick" && event.button !== 1) return;

  var target = event.target;
  if (!target || !target.closest) return;

  var el = target.closest("a, button");
  if (!el) return;

  var href = el.getAttribute("href") || "";
  var venture = ventureFor(el, href);
  if (venture) {
    track("venture_click", {
      venture: venture,
      link_url: href,
      placement: placementFor(el)
    });
    return;
  }

  var method = contactMethod(el, href);
  if (method) {
    track("contact_click", {
      method: method,
      placement: placementFor(el)
    });
    return;
  }

  if (el.matches("a.hero-cta, button.hero-cta, a.cta, button.cta")) {
    track("cta_click", {
      cta_text: (el.textContent || "").replace(/\s+/g, " ").trim(),
      placement: placementFor(el)
    });
  }
}

function onSubmit(event) {
  var form = event.target;
  if (!form || form.tagName !== "FORM") return;
  if (!isContactForm(form)) return;
  track("contact_click", {
    method: "form",
    placement: placementFor(form)
  });
}

function track(eventName, params) {
  if (typeof window.gtag !== "function") return;
  var payload = { transport_type: "beacon" };
  Object.keys(params).forEach(function (key) {
    payload[key] = params[key];
  });

  // gtag.js no longer reads transport_type. It queues the event and later
  // POSTs it with fetch, which a new-tab or navigation click cancels.
  // Flush on pagehide, and deliver that flush with sendBeacon.
  var nativeFetch = window.fetch;
  if (typeof nativeFetch === "function" && navigator.sendBeacon) {
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      if (String(url).indexOf("/g/collect") !== -1) {
        try {
          var body = init && init.body;
          var sent = body ? navigator.sendBeacon(url, body) : navigator.sendBeacon(String(url));
          if (sent) return Promise.resolve(new Response(null, { status: 204 }));
        } catch (err) {}
      }
      return nativeFetch.apply(window, arguments);
    };
  }

  try {
    window.gtag("event", eventName, payload);
    if (typeof PageTransitionEvent === "function") {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: false }));
    }
  } finally {
    if (typeof nativeFetch === "function") window.fetch = nativeFetch;
  }
}

function ventureFor(el, href) {
  if (el.tagName !== "A" || !href || href.charAt(0) === "#") return null;
  var url;
  try {
    url = new URL(href, window.location.href);
  } catch (err) {
    return null;
  }
  var host = url.hostname.replace(/^www\./i, "").toLowerCase();
  if (host === "ridereadycycling.com") return "rideready";
  if (host === "apps.apple.com" && /id6760448667/.test(url.pathname)) return "rideready";
  if (host === "readquantumshift.com") return "quantum_shift";
  if ((host === "youtube.com" || host === "youtu.be") && /sleepycities/i.test(url.pathname)) return "sleepy_cities";
  return null;
}

function contactMethod(el, href) {
  if (el.tagName === "A" && /^mailto:/i.test(href)) return "email";
  if (el.tagName === "A" && /^tel:/i.test(href)) return "phone";
  if (el.matches("a.contact-cta, button.contact-cta, a.contact-button, button.contact-button")) {
    if (/^mailto:/i.test(href)) return "email";
    if (/^tel:/i.test(href)) return "phone";
    return "form";
  }
  return null;
}

function isContactForm(form) {
  var action = form.getAttribute("action") || "";
  if (/^mailto:/i.test(action)) return true;
  if (form.classList.contains("contact-form") || form.id === "contact-form") return true;
  return !!form.closest("#contact, .contact, .contact-form");
}

function placementFor(el) {
  if (el.closest(".hero")) return "hero";
  if (el.closest(".venture-card")) return "venture_card";
  if (el.closest("footer")) return "footer";
  if (el.closest(".site-header")) return "header";
  return "page";
}
