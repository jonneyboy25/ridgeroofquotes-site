(function () {
  "use strict";
  var form = document.getElementById("quote-form");
  if (!form) return;

  var steps = Array.prototype.slice.call(form.querySelectorAll(".step"));
  var progressBtns = Array.prototype.slice.call(document.querySelectorAll(".form-progress button"));
  var errorEl = document.getElementById("form-error");
  var current = 0;

  function showError(msg) {
    errorEl.textContent = msg || "";
    errorEl.classList.toggle("show", !!msg);
  }
  function setStep(i, quiet) {
    current = i;
    steps.forEach(function (s, idx) { s.classList.toggle("active", idx === i); });
    progressBtns.forEach(function (b, idx) {
      b.setAttribute("aria-current", idx === i ? "step" : "false");
      b.classList.toggle("is-done", idx < i);
    });
    showError("");
    var h = steps[i] && steps[i].querySelector(".step-title");
    if (h && !quiet) h.focus({ preventScroll: true });
  }
  function checked(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : "";
  }
  function val(name) {
    var el = form.elements[name];
    return el && typeof el.value === "string" ? el.value.trim() : "";
  }
  function validPhone(p) {
    var d = p.replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    return d.length === 10;
  }
  function formatPhone(p) {
    var d = p.replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    return d.length === 10 ? "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6) : p;
  }

  function validate(i) {
    if (i === 0) {
      if (!checked("propertyType")) return "Please choose the type of property.";
      if (!checked("serviceNeeded")) return "Please choose the service you need.";
    } else if (i === 1) {
      if (!checked("roofType")) return "Please choose the roof type (Not sure is fine).";
      if (!checked("roofAge")) return "Please choose your roof’s approximate age.";
      if (!checked("insuranceClaim")) return "Please tell us whether this involves an insurance claim.";
      if (!checked("timeline")) return "Please choose a timeline.";
    } else if (i === 2) {
      if (!val("state")) return "Please choose your state.";
      if (val("city").length < 2) return "Please enter your city or town.";
      if (!/^\d{5}$/.test(val("zip"))) return "Please enter a 5-digit ZIP code.";
    } else if (i === 3) {
      if (!val("firstName") || !val("lastName")) return "Please enter your first and last name.";
      if (!validPhone(val("phone"))) return "Please enter a valid 10-digit U.S. phone number.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("email"))) return "Please enter a valid email address.";
      if (!form.elements.consent.checked) return "Please check the consent box if you want a local roofing specialist to contact you. It is required to submit this request.";
    }
    return "";
  }

  form.addEventListener("click", function (e) {
    var next = e.target.closest("[data-next]");
    var back = e.target.closest("[data-back]");
    if (next) {
      e.preventDefault();
      var err = validate(current);
      if (err) { showError(err); return; }
      if (current < steps.length - 1) setStep(current + 1);
    }
    if (back) {
      e.preventDefault();
      if (current > 0) setStep(current - 1);
    }
  });
  progressBtns.forEach(function (b, idx) {
    b.addEventListener("click", function () { if (idx <= current) setStep(idx); });
  });

  var phone = form.elements.phone;
  phone.addEventListener("blur", function () { if (validPhone(phone.value)) phone.value = formatPhone(phone.value); });

  // Landing context: ?state=ohio&region=columbus preselects the state and records which page the visitor came from.
  var qs = new URLSearchParams(window.location.search);
  var qState = (qs.get("state") || "").toLowerCase();
  var sel = form.elements.state;
  if (qState && sel) {
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === qState) sel.value = qState;
  }
  // ?type=residential|commercial|multi-family|storm preselects the project type.
  var qType = (qs.get("type") || "").toLowerCase();
  function pick(name, value) {
    var r = form.querySelector('input[name="' + name + '"][value="' + value + '"]');
    if (r) r.checked = true;
  }
  if (qType === "storm") { pick("serviceNeeded", "storm-hail-damage"); }
  else if (qType === "metal") { pick("serviceNeeded", "metal-roof"); pick("roofType", "metal"); }
  else if (qType === "emergency") { pick("serviceNeeded", "emergency-tarping"); pick("timeline", "emergency-leak"); }
  else if (qType === "siding") { pick("serviceNeeded", "siding-gutters"); }
  else if (qType) { pick("propertyType", qType); }
  if (form.elements.landingRegion) form.elements.landingRegion.value = (qs.get("region") || "").toLowerCase().replace(/[^a-z-]/g, "");

  // Only submit the form natively (Netlify Forms) once the final step is valid.
  form.addEventListener("submit", function (e) {
    var err = validate(3) || validate(2) || validate(1) || validate(0);
    if (err) { e.preventDefault(); showError(err); return; }
    var now = new Date().toISOString();
    var consent = document.getElementById("consent-text");
    form.elements.consentText.value = consent ? consent.textContent.replace(/\s+/g, " ").trim() : "";
    form.elements.consentTimestamp.value = now;
    form.elements.submittedAt.value = now;
    form.elements.pageUrl.value = window.location.href;
    form.elements.referrer.value = document.referrer || "";
    phone.value = formatPhone(phone.value);
    if (typeof window.gtag === "function") {
      window.gtag("event", "generate_lead", { transport_type: "beacon", property_type: checked("propertyType"), service: checked("serviceNeeded"), roof_type: checked("roofType"), urgency: checked("timeline"), landing_region: form.elements.landingRegion ? form.elements.landingRegion.value : "" });
    }
    var btn = form.querySelector('[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
  });

  setStep(0, true);
})();

// Ohio roof cost estimator (home page). Rough planning ranges only.
(function () {
  "use strict";
  var box = document.getElementById("estimator");
  if (!box) return;
  var ids = ["est-size", "est-stories", "est-pitch", "est-type"];
  function money(n) { return "$" + (Math.round(n / 100) * 100).toLocaleString("en-US"); }
  function calc() {
    var size = parseFloat(document.getElementById("est-size").value);
    var stories = parseFloat(document.getElementById("est-stories").value);
    var pitch = parseFloat(document.getElementById("est-pitch").value);
    var t = document.getElementById("est-type").value.split("-");
    var area = size / stories * 1.15 * pitch;   // footprint + overhangs/garage, adjusted for pitch
    var lo = Math.max(area * parseFloat(t[0]), 4000), hi = Math.max(area * parseFloat(t[1]), 6500);
    document.getElementById("est-out").textContent = money(lo) + " – " + money(hi);
    document.getElementById("est-area").textContent = "About " + (Math.round(area / 100) * 100).toLocaleString("en-US") + " sq ft of roof";
  }
  ids.forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener("change", calc); });
  calc();
})();
