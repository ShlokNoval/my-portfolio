document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");
  const button = document.getElementById("submit-btn");
  button.disabled = false;
  let pending = false;
  let initialized = false;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    status.className = "form-status";
    if (!window.emailjs) {
      status.textContent =
        "Messaging is unavailable. Your draft is here. Please use the email link below.";
      status.classList.add("error");
      return;
    }
    pending = true;
    button.disabled = true;
    button.textContent = "Sending…";
    form.setAttribute("aria-busy", "true");
    status.textContent = "Sending your message…";
    try {
      if (!initialized) {
        emailjs.init("8UjPM87z8yYEmYYsq");
        initialized = true;
      }
      await emailjs.sendForm("service_ey6jkd4", "template_c2imz39", form);
      status.textContent =
        "Message sent successfully. Thank you for getting in touch.";
      status.classList.add("success");
      form.reset();
    } catch (error) {
      status.textContent =
        "Failed to send message. Your draft is saved here. Please try again or use the email link below.";
      status.classList.add("error");
    } finally {
      pending = false;
      button.disabled = false;
      button.textContent = "Send Message";
      form.removeAttribute("aria-busy");
    }
  });
});
