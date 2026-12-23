/* Notifications: messages, approvals, VIP, ads and announcements */
(() => {
  if (!window.firebase || !firebase.apps.length) return;
  const db = firebase.database();
  let refs = [], user = null;
  const canAsk = "Notification" in window && "serviceWorker" in navigator;
  if (canAsk) navigator.serviceWorker.register("sw.js").catch(() => {});

  const bell = document.createElement("button");
  bell.className = "btn btn-outline"; bell.textContent = "🔔 Turn on alerts";
  const showBell = () => bell.classList.toggle("hidden", !canAsk || Notification.permission === "granted");
  bell.onclick = async () => {
    if (await Notification.requestPermission() === "granted") alertUser("Alerts are on.");
    else alertUser("Alerts are blocked. Allow notifications in your browser settings.");
    showBell();
  };
  document.querySelector(".top-user").append(bell); showBell();

  async function alertUser(text) {
    const t = document.getElementById("toast");
    t.textContent = "🔔 " + text; t.classList.remove("hidden");
    setTimeout(() => t.classList.add("hidden"), 5000);
    if (canAsk && Notification.permission === "granted") {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification("DataHub GH", { body: text, icon: "icon-192.png" });
    }
  }

  // items() returns [[unique id, message]]; only ids not seen before raise an alert
  function watch(path, items, atLogin) {
    let seen = null;
    const ref = db.ref(path);
    ref.on("value", s => {
      const now = items(s.val());
      if (!seen) { seen = new Set(); if (atLogin && now.length) alertUser(atLogin(now.length)); }
      else now.filter(([id]) => !seen.has(id)).forEach(([, msg]) => alertUser(msg));
      now.forEach(([id]) => seen.add(id));
    }, () => {});
    refs.push([ref]);
  }
  const list = v => Object.entries(v || {});

  firebase.auth().onAuthStateChanged(u => {
    refs.forEach(([r]) => r.off("value")); refs = []; user = u;
    if (!u) return;
    // attach after app.js has set up its own listeners
    setTimeout(() => {
      if (user !== u) return;
      watch("inbox/" + u.uid, v => list(v).filter(([, c]) => c.unread).map(([id, c]) => [id + c.at, `New message from ${c.name || "Member"}`]), n => `You have ${n} unread chat(s).`);
      if (u.uid === OWNER_UID) {
        watch("paymentRequests", v => list(v).filter(([, r]) => r.status === "pending").map(([id, r]) => [id, `New ${r.type} request from ${r.email}`]), n => `${n} payment/VIP request(s) waiting.`);
        watch("adRequests", v => list(v).map(([id, a]) => [id + a.at, `New ad to approve: ${a.title}`]), n => `${n} ad(s) waiting for approval.`);
        watch("sellerListings", v => list(v).filter(([, x]) => x.status === "pending").map(([id, x]) => [id, `New website to approve: ${x.websiteName}`]), n => `${n} website(s) waiting for approval.`);
      } else {
        watch("sellerListings", v => list(v).filter(([, x]) => x.uid === u.uid && x.status === "approved").map(([id, x]) => [id, `${x.websiteName} is approved and live.`]));
        ["vipMembers", "vipSellers"].forEach(p => watch(`${p}/${u.uid}`, v => v ? [[v.until, "Your VIP is active. Enjoy!"]] : []));
        watch("ads/" + u.uid, v => v ? [[v.until, "Your ad is approved and running."]] : []);
        watch("settings/announcement", v => v ? [[v, "📢 " + v]] : []);
      }
    }, 0);
  });
})();
