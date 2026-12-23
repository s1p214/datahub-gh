/* DataHub GH — Firebase Realtime Database app */
(() => {
  const $ = (id) => document.getElementById(id);
  const SUPPORT_EMAIL = "bentilchris54@gmail.com";
  const OWNER = typeof OWNER_UID !== "undefined" ? OWNER_UID : "";
  const isConfigured = typeof firebaseConfig !== "undefined" && firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("PASTE_");
  let auth, db, currentUser = null, profile = null, authMode = "signup", activeTab = "overview";
  let allListings = {}, siteCfg = {}, ads = {}, paid = {}, presenceFor = null;
  let signingUp = false, chatOff = null;
  // VIP plans: change names, prices (GH₵) and days here
  const VIP_PLANS = {
    cweek:    {name:"Customer VIP Week",     price:3,   days:7},
    cmonth:   {name:"Customer VIP Month",    price:10,  days:30},
    cquarter: {name:"Customer VIP 3 Months", price:25,  days:90},
    week:     {name:"Seller VIP Week",       price:15,  days:7,  seller:true},
    month:    {name:"Seller VIP Month",      price:40,  days:30, seller:true},
    quarter:  {name:"Seller VIP 3 Months",   price:100, days:90, seller:true}
  };
  let member = null, savedIds = {}, memberRefs = [];
  const isMember = () => !!currentUser && ((member?.until || 0) > Date.now() || isVip(currentUser.uid));
  let vips = {};
  const isVip = uid => (vips[uid]?.until || 0) > Date.now();
  const stopChat = () => { if (chatOff) { chatOff(); chatOff = null; } };

  const esc = (v="") => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = (v) => { try { const u = new URL(v); return ["http:","https:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } };
  const isOwner = () => !!currentUser && currentUser.uid === OWNER;
  const toast = (msg) => { $("toast").textContent = msg; $("toast").classList.remove("hidden"); setTimeout(()=>$("toast").classList.add("hidden"), 3500); };
  const dateText = (n) => n ? new Date(n).toLocaleDateString() : "—";
  const key = (s) => String(s || "").replace(/[.#$/[\]]/g,"").slice(0,70);

  if (!isConfigured) {
    $("publicListings").innerHTML = `<div class="empty-state">Firebase setup is not complete. Open <b>firebase-config.js</b> and paste your existing Firebase configuration values.</div>`;
  } else {
    firebase.initializeApp(firebaseConfig);
    auth = firebase.auth(); db = firebase.database();
    auth.onAuthStateChanged(async user => {
      currentUser = user;
      if (!user) { ["sellerListings","ads","paid","settings","vipSellers"].forEach(p=>db.ref(p).off()); memberRefs.forEach(r=>r.off()); memberRefs=[]; member=null; savedIds={}; vips={}; allListings={}; ads={}; renderAds(); $("publicListings").innerHTML=""; stopChat(); profile = null; $("workspaceContent").innerHTML = ""; showPublic(); return; }
      watchData();
      if (signingUp) return; // the signup form saves the profile first, then loads it
      try { await loadProfile(user); }
      catch (e) { console.error(e); toast("Could not load your account: " + e.message); }
    });
  }

  async function loadProfile(user) {
    const ref = db.ref("users/" + user.uid);
    profile = (await ref.once("value")).val();
    if (!profile) { // login exists but has no profile: create a basic customer one
      const fresh = {name:user.displayName||"",email:user.email,role:"customer",createdAt:Date.now(),status:"active",plan:"Free trial",vip:false};
      await ref.set(fresh);
      profile = fresh;
    }
    showApp();
    if (presenceFor !== user.uid) {
      presenceFor = user.uid;
      db.ref(".info/connected").on("value", s => { if (s.val() && auth.currentUser?.uid === user.uid) { const p=db.ref("presence/"+user.uid); p.onDisconnect().set(Date.now()); p.set(true); } });
    }
  }

  function showPublic() {
    $("publicPage").classList.remove("hidden"); $("appPage").classList.add("hidden");
    $("topActions").classList.remove("hidden");
  }
  function showApp() {
    $("publicPage").classList.add("hidden"); $("appPage").classList.remove("hidden");
    $("topActions").classList.add("hidden");
    const name = profile.name || currentUser.email || "Member";
    $("sideName").textContent = name; $("sideRole").textContent = isOwner() ? "Owner" : "Member";
    $("sideAvatar").textContent = name[0].toUpperCase(); $("topAvatar").textContent = name[0].toUpperCase();
    $("topEmail").textContent = currentUser.email || "";
    buildNav(); renderTab("overview");
  }
  function buildNav() {
    let items = [["overview","⌂","Home"],["directory","⌕","Browse websites"],["submit","＋","Add my website"],["myListings","▤","My websites"],["myAd","📣","My ad"],["saved","⭐","Saved sellers"],["plans","◇","Seller plan"],["messages","💬","Messages"],["vip","✦","VIP membership"],["contact","✉","Contact support"]];
    if (isOwner()) items = [["messages","💬","Messages"],["vipRequests","👑","VIP requests"],["adApprovals","📣","Ad approvals"],["submit","＋","Add website"],["overview","⌂","Overview"],["listings","▤","Provider listings"],["applications","◷","Seller applications"],["members","♙","Members"],["plans","◇","Seller plans"],["requests","✉","Payment requests"],["settings","⚙","Owner settings"]];
    $("sideNav").innerHTML = items.map(([id,ico,label])=>`<button class="nav-item ${activeTab===id?'active':''}" data-tab="${id}"><span>${ico}</span>${label}</button>`).join("");
    $("sideNav").querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>renderTab(b.dataset.tab)));
  }

  function watchData() {
    if (!db) return;
    ["sellerListings","ads","paid","settings","vipSellers"].forEach(p=>db.ref(p).off());
    memberRefs.forEach(r=>r.off());
    memberRefs=[db.ref("vipMembers/"+currentUser.uid), db.ref("saved/"+currentUser.uid)];
    const redraw=()=>{ renderAds(); if (isMember()) document.querySelectorAll(".ad-slot").forEach(e=>e.innerHTML=""); if (profile && ["directory","saved","vip"].includes(activeTab)) renderTab(activeTab); };
    memberRefs[0].on("value", s => { member = s.val(); redraw(); }, ()=>{});
    memberRefs[1].on("value", s => { savedIds = s.val() || {}; redraw(); }, ()=>{});
    db.ref("vipSellers").on("value", s => { vips = s.val() || {}; renderPublicListings(); if (profile && ["directory","myListings","vip"].includes(activeTab)) renderTab(activeTab); });
        db.ref("paid").on("value", s => { paid = s.val() || {}; renderPublicListings(); if (profile && ["overview","directory","myListings"].includes(activeTab)) renderTab(activeTab); });
    db.ref("settings").on("value", s => { siteCfg = s.val() || {}; });
    db.ref("ads").on("value", s => { ads = s.val() || {}; renderAds(); if (profile && ["listings","applications"].includes(activeTab)) renderTab(activeTab); });
    try {
      db.ref("sellerListings").on("value", snap => {
        allListings = snap.val() || {};
        renderPublicListings();
        if (currentUser && profile && !["submit","messages","chat","myAd","adApprovals","members","plans","vip","vipRequests"].includes(activeTab)) renderTab(activeTab);
      });
    } catch(e) { $("publicListings").innerHTML = `<div class="empty-state">Unable to load listings right now.</div>`; }
  }
  function listingCard(id, item, ownerView=false) {
    const locked = paid[item.uid]==="pending" && !isOwner() && item.uid!==currentUser?.uid;
    const url = locked ? "" : safeUrl(item.websiteUrl);
    const extra = locked ? "" : (item.links||[]).map(safeUrl).filter(Boolean).map(l=>`<a class="extra-link" href="${esc(l)}" target="_blank" rel="noopener noreferrer">${esc(new URL(l).hostname)}</a>`).join("");
    const networks = (item.networks || []).join(" · ");
    return `<article class="listing-card ${locked?"locked":""} ${paid[item.uid]==="active"||isVip(item.uid)?"featured":""}">${locked?'<em class="lock-note">🔒 Temporarily unavailable</em>':isVip(item.uid)?'<em class="star">👑 VIP seller</em>':paid[item.uid]==="active"?'<em class="star">★ Featured</em>':""}
      <div class="listing-card-head"><div class="provider-icon">${esc((item.websiteName||"D").charAt(0).toUpperCase())}</div><span class="status status-${esc(item.status||"approved")}">${esc(item.status||"approved")}</span></div>
      <h3>${esc(item.websiteName)}</h3><p class="muted">${esc(item.description || "Independent data provider website.")}</p>
      <div class="network-tags">${networks ? networks.split(" · ").map(n=>`<span>${esc(n)}</span>`).join("") : "<span>Network details not provided</span>"}</div>
      <div class="listing-meta"><span>Added ${dateText(item.createdAt)}</span>${item.priceInfo?`<b>${esc(item.priceInfo)}</b>`:""}</div>
      <div class="card-actions">${extra}${url?`<a class="btn btn-primary full" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Visit website ↗</a>`:"<span class='muted'>Website link unavailable</span>"}
      ${currentUser&&item.uid&&item.uid!==currentUser.uid?`<button class="btn btn-outline full" data-chat="${esc(item.uid)}" data-name="${esc(item.sellerName||item.websiteName)}">💬 Chat privately</button>`:""}
      ${isMember()?`<button class="btn btn-outline full" data-save="${esc(id)}">${savedIds[id]?"★ Saved (tap to remove)":"☆ Save seller"}</button>`:""}
      ${ownerView?`<button class="btn btn-outline full" data-delete-listing="${esc(id)}">Remove listing</button>`:""}</div>
    </article>`;
  }
  const isImg = v => typeof v === "string" && v.startsWith("data:image/");
  const featured = rows => { const rank = u => (isVip(u)?2:0) + (paid[u]==="active"?1:0); return rows.sort((a,b) => rank(b[1].uid) - rank(a[1].uid)); };
  function renderAds() {
    const html = isMember() ? "" : Object.entries(ads).filter(([id,a]) => a.until > Date.now() && (a.title || allListings[id]?.status === "approved")).map(([id,a]) => {
      const x = a.title ? a : {title:allListings[id].websiteName, text:allListings[id].description, url:allListings[id].websiteUrl};
      return `<a class="ad" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener sponsored">${isImg(x.image)?`<img src="${esc(x.image)}" alt="">`:""}<small>Sponsored</small><b>${esc(x.title)}</b><span>${esc(x.text)}</span></a>`;
    }).join("");
    document.querySelectorAll(".ad-slot").forEach(e => e.innerHTML = html);
  }
  function renderPublicListings() {
    renderAds();
    const q = ($("publicSearch")?.value || "").toLowerCase();
    const network = $("publicNetwork")?.value || "";
    const rows = Object.entries(allListings).filter(([id,x]) => x.status === "approved" && (!q || `${x.websiteName} ${x.description} ${(x.networks||[]).join(" ")}`.toLowerCase().includes(q)) && (!network || (x.networks||[]).includes(network)));
    featured(rows); $("publicListings").innerHTML = rows.length ? rows.map(([id,x])=>listingCard(id,x)).join("") : `<div class="empty-state">No approved providers match your search yet. Please check again soon.</div>`;
  }
  $("publicSearch").addEventListener("input", renderPublicListings);
  $("publicNetwork").addEventListener("change", renderPublicListings);

  function renderTab(tab) {
    stopChat(); activeTab = tab; buildNav();
    const titles = {myAd:"My ad",adApprovals:"Ad approvals",messages:"Messages",overview:"Overview",directory:"Explore providers",saved:"Saved providers",vip:"VIP membership",contact:"Contact support",myListings:"My websites",submit:"Submit a website",plans:"Plans & payments",listings:"Provider listings",applications:"Seller applications",members:"Members",requests:"Payment requests",settings:"Owner settings",vipRequests:"VIP requests"};
    $("pageTitle").textContent = titles[tab] || "Workspace";
    $("roleEyebrow").textContent = isOwner() ? "OWNER CONTROL CENTER" : "YOUR ACCOUNT";
    const views = {myAd, adApprovals, messages, overview, directory, saved, vip, contact, myListings, submit, plans, listings, applications, members, requests, settings, vipRequests};
    (views[tab] || overview)();
    if(tab==="overview") dashboardExtras();
    if(tab==="plans"&&!isOwner()) addPayButtons();
    if (tab==="overview") {
      const pics={directory:"🔎",saved:"⭐",vip:"👑",contact:"📞",messages:"💬",myListings:"🌐",submit:"➕",plans:"💳",myAd:"📣",adApprovals:"✅",listings:"🗂️",applications:"📝",members:"👥",requests:"💰",settings:"⚙️",vipRequests:"👑"};
      const tiles=[...$("sideNav").querySelectorAll("[data-tab]")].filter(b=>b.dataset.tab!=="overview").map(b=>`<button class="tile" data-goto="${b.dataset.tab}"><span>${pics[b.dataset.tab]||"✨"}</span>${b.lastChild.textContent}</button>`).join("");
      $("workspaceContent").insertAdjacentHTML("afterbegin",`<div class="tiles">${tiles}</div>`);
    }
    if (!isOwner() && ["overview","directory"].includes(tab)) { $("workspaceContent").insertAdjacentHTML("afterbegin",'<div class="ad-slot"></div>'); renderAds(); }
  }
  function setContent(html) { $("workspaceContent").innerHTML = html; }

  function overview() {
    if(!isOwner()) return setContent(`<div class="welcome-panel"><div><h2>Buy and sell from one account.</h2><p>Browse seller websites, or add your own for approval.</p></div></div>`);
    const approved = Object.values(allListings).filter(x=>x.status==="approved").length;
    const mine = Object.values(allListings).filter(x=>x.uid===currentUser.uid).length;
    if (isOwner()) setContent(`<div class="welcome-panel"><div><div class="eyebrow">ADMINISTRATOR</div><h2>Welcome to your control center.</h2><p>Review providers, manage seller plans and verify manual membership payments.</p></div><span class="welcome-icon">✦</span></div><div class="metric-grid"><div class="metric"><span>Approved providers</span><b>${approved}</b></div><div class="metric"><span>All submissions</span><b>${Object.keys(allListings).length}</b></div><div class="metric"><span>Owner account</span><b>Active</b></div></div><div class="panel"><h3>Quick actions</h3><div class="quick-actions"><button class="btn btn-primary" data-goto="applications">Review seller applications</button><button class="btn btn-outline" data-goto="requests">Review payment requests</button><button class="btn btn-outline" data-goto="listings">Manage directory</button></div></div>`);
    else if (profile.role==="seller") setContent(`<div class="welcome-panel"><div><div class="eyebrow">SELLER WORKSPACE</div><h2>Grow your audience with DataHub GH.</h2><p>Submit your website for review. Once approved, customers can discover it and visit your website directly.</p><button class="btn btn-primary" data-goto="submit">Submit a website</button></div><span class="welcome-icon">↗</span></div><div class="metric-grid"><div class="metric"><span>Your submissions</span><b>${mine}</b></div><div class="metric"><span>Public providers</span><b>${approved}</b></div><div class="metric"><span>Current plan</span><b>${esc(profile.plan||"Free trial")}</b></div></div><div class="notice">DataHub GH is a directory. Customers complete data purchases on your website, not through DataHub GH.</div>`);
    else setContent(`<div class="welcome-panel"><div><div class="eyebrow">CUSTOMER WORKSPACE</div><h2>Discover data providers in one place.</h2><p>Explore approved websites, compare their network information and visit a provider directly.</p><button class="btn btn-primary" data-goto="directory">Explore providers</button></div><span class="welcome-icon">⌕</span></div><div class="metric-grid"><div class="metric"><span>Approved providers</span><b>${approved}</b></div><div class="metric"><span>Your account</span><b>Active</b></div><div class="metric"><span>Membership</span><b>${esc(profile.vip?"VIP":"Standard")}</b></div></div><div class="panel"><h3>Have your own data website?</h3><p>Switch to a seller account and submit it for approval.</p><button class="btn btn-primary" id="becomeSeller">Become a seller</button></div><div class="notice">DataHub GH does not process payments for data bundles. Check the provider's terms and details before paying them.</div>`);
    bindGoto();
    const b = $("becomeSeller");
    if (b) b.onclick = async () => {
      if (!confirm("Switch this account to a seller account?")) return;
      try { await db.ref("users/"+currentUser.uid+"/role").set("seller"); profile.role="seller"; showApp(); toast("You are now a seller. Submit your website."); }
      catch (e) { toast(e.message); }
    };
  }
  function messages(){ openChat(); }
  function openChat(other, otherName){
    stopChat(); activeTab="messages"; buildNav(); $("pageTitle").textContent="Messages";
    const me=currentUser.uid, cid=other&&[me,other].sort().join("_"), offs=[];
    chatOff=()=>offs.forEach(f=>f());
    const watch=(ref,fn)=>{const h=ref.on("value",x=>fn(x.val()),e=>toast(e.message));offs.push(()=>ref.off("value",h));};
    setContent(`<div class="wa ${other?"open":""}"><aside><input id="chatSearch" placeholder="Search chats">${isOwner()?"":`<button class="btn btn-primary full" data-chat="${esc(OWNER)}" data-name="DataHub Admin">Chat with admin</button>`}<div id="inbox"></div></aside><section>${other?`<header><button class="text-button" data-goto="messages">←</button><div class="avatar">${esc(otherName[0]||"?")}</div><div><b>${esc(otherName)}</b><small id="seen"></small></div></header><div class="chat-box" id="chatBox"></div><div class="emoji">${["👍","😊","🙏","🔥","✅","📶"].map(x=>`<button type="button">${x}</button>`).join("")}</div><form class="chat-form" id="chatForm"><input id="chatText" maxlength="1000" placeholder="Message" autocomplete="off" required><button class="btn btn-primary">➤</button></form>`:"<p class='wa-empty'>Choose a chat to start messaging.</p>"}</section></div>`);
    let rows=[];
    const list=()=>{const q=$("chatSearch").value.toLowerCase();$("inbox").innerHTML=rows.map(([uid,c])=>({uid,c,n:uid===OWNER?"DataHub Admin":(c.name||"Member")})).filter(r=>r.n.toLowerCase().includes(q)).map(({uid,c,n})=>`<button class="wa-row ${uid===other?"active":""}" data-chat="${esc(uid)}" data-name="${esc(n)}"><span class="avatar">${esc(n[0])}</span><span><b>${esc(n)}</b><small>${esc(c.last)}</small></span>${c.unread&&uid!==other?"<i></i>":""}</button>`).join("");};
    $("chatSearch").oninput=list;
    watch(db.ref("inbox/"+me),v=>{rows=Object.entries(v||{}).sort((a,b)=>b[1].at-a[1].at);list();if(other&&v?.[other]?.unread)db.ref(`inbox/${me}/${other}/unread`).set(false);});
    if(!other)return;
    let msgs={}, theirs={}, online;
    const status=()=>{$("seen").textContent=theirs.typing?"typing…":online===true?"online":online?"last seen "+new Date(online).toLocaleString():"";};
    const draw=()=>{let day="";const box=$("chatBox");
      box.innerHTML=Object.entries(msgs).map(([id,m])=>{const d=new Date(m.at).toDateString(),head=d!==day?`<div class="day">${day=d}</div>`:"",mine=m.from===me;
        return head+`<div class="bubble ${mine?"mine":""}">${esc(m.text)}<small>${new Date(m.at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})} ${mine?`<span class="${theirs.read>=m.at?"read":""}">${theirs.read>=m.at?"✓✓":"✓"}</span>${m.deleted?"":` <button data-del="${esc(id)}">Delete</button>`}`:""}</small></div>`;}).join("")||"<p class='muted'>Say hello. Never share passwords or MoMo PINs.</p>";
      box.scrollTop=box.scrollHeight;};
    watch(db.ref("chats/"+cid).limitToLast(100),v=>{msgs=v||{};draw();const last=Object.values(msgs).pop();if(last&&last.from!==me)db.ref(`meta/${cid}/${me}/read`).set(last.at);});
    watch(db.ref(`meta/${cid}/${other}`),v=>{theirs=v||{};status();draw();});
    watch(db.ref("presence/"+other),v=>{online=v;status();});
    const typing=db.ref(`meta/${cid}/${me}/typing`); let timer;
    offs.push(()=>{clearTimeout(timer);typing.set(false);});
    $("chatText").oninput=()=>{typing.set(true);clearTimeout(timer);timer=setTimeout(()=>typing.set(false),2000);};
    document.querySelector(".emoji").onclick=e=>{if(e.target.tagName==="BUTTON")$("chatText").value+=e.target.textContent;};
    $("chatBox").onclick=async e=>{const id=e.target.dataset.del;if(!id||!confirm("Delete this message for both of you?"))return;const m=msgs[id];try{await db.ref(`chats/${cid}/${id}`).set({from:me,text:"🚫 Message deleted",at:m.at,deleted:true});for(const p of [`inbox/${me}/${other}`,`inbox/${other}/${me}`])if(rows.find(r=>r[0]===other)?.[1].at===m.at)await db.ref(p+"/last").set("🚫 Message deleted");}catch(err){toast(err.message);}};
    $("chatForm").onsubmit=async e=>{
      e.preventDefault(); const text=$("chatText").value.trim(); if(!text)return;
      const at=Date.now(), id=db.ref("chats/"+cid).push().key, last=text.slice(0,80);
      $("chatText").value=""; typing.set(false);
      try{await db.ref().update({[`chats/${cid}/${id}`]:{from:me,text,at},[`inbox/${me}/${other}`]:{name:otherName,last,at},[`inbox/${other}/${me}`]:{name:profile.name||"Member",last,at,unread:true}});}
      catch(err){$("chatText").value=text;toast(err.message);}
    };
  }
  function myAd(){
        setContent(`<div class="form-panel"><h2>Upload your ad</h2><p>Ad fee for 30 days: GH₵${esc(siteCfg.adPrice??"ask admin")}. Pay the admin, then wait for approval. Sending again replaces your waiting ad.</p><form id="adForm" class="stack-form"><label>Headline<input name="title" required maxlength="60"></label><label>Message<textarea name="text" required maxlength="160"></textarea></label><label>Link<input name="url" type="url" required></label><label>Picture (optional)<input name="pic" type="file" accept="image/*"></label><button class="btn btn-primary">Send ad</button><p class="form-message" id="adMsg"></p></form></div>`);
    $("adForm").onsubmit=async e=>{
      e.preventDefault(); const form=e.target, f=new FormData(form), msg=$("adMsg"), url=safeUrl(f.get("url"));if(!isOwner()&&profile.role==="customer"){try{await db.ref("users/"+currentUser.uid+"/role").set("seller");profile.role="seller";}catch(err){toast(err.message);return;}}
      if(!url){msg.textContent="Enter a valid web address.";return;}
      try{
        let image=""; const file=f.get("pic");
        if(file&&file.size){const img=await createImageBitmap(file),k=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=img.width*k;c.height=img.height*k;c.getContext("2d").drawImage(img,0,0,c.width,c.height);image=c.toDataURL("image/jpeg",.7);}
        if(image.length>300000) throw new Error("Picture is too large. Choose a smaller one.");
        await db.ref("adRequests/"+currentUser.uid).set({title:String(f.get("title")).trim(),text:String(f.get("text")).trim(),url,image,at:Date.now()});
        msg.textContent="Ad sent for approval."; form.reset();
      }catch(err){msg.textContent=err.message;}
    };
  }
  async function adApprovals(){
    if(!isOwner()) return overview();
    try{
      const rows=(await db.ref("adRequests").once("value")).val()||{};
      const card=(id,a,btns)=>`<div class="admin-row"><div>${isImg(a.image)?`<img class="ad-thumb" src="${esc(a.image)}" alt="">`:""}<b>${esc(a.title)}</b><p>${esc(a.text)}</p><a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener">${esc(a.url)}</a></div><div class="row-actions">${btns}</div></div>`;
      setContent(`<div class="panel"><h3>Waiting ads</h3><div class="admin-list">${Object.entries(rows).map(([id,a])=>card(id,a,`<button class="btn btn-primary" data-ok="${esc(id)}">Approve (paid)</button><button class="btn btn-outline" data-ok="${esc(id)}" data-free="1">Approve free</button><button class="btn btn-quiet" data-no="${esc(id)}">Reject</button>`)).join("")||"<p>Nothing waiting.</p>"}</div></div><div class="panel"><h3>Running ads</h3><div class="admin-list">${Object.entries(ads).filter(([id,a])=>a.title&&a.until>Date.now()).map(([id,a])=>card(id,a,`<button class="btn btn-outline" data-stop="${esc(id)}">Stop</button>`)).join("")||"<p>No uploaded ads running.</p>"}</div></div>`);
      const run=async p=>{try{await p;adApprovals();}catch(e){toast(e.message);}};
      document.querySelectorAll("[data-ok]").forEach(b=>b.onclick=()=>{const id=b.dataset.ok,free=!!b.dataset.free;if(!free&&!confirm("Has the money arrived in your MoMo account?"))return;run(db.ref().update({["ads/"+id]:{...rows[id],free,until:Date.now()+30*864e5},["adRequests/"+id]:null}));});
      document.querySelectorAll("[data-no]").forEach(b=>b.onclick=()=>run(db.ref("adRequests/"+b.dataset.no).remove()));
      document.querySelectorAll("[data-stop]").forEach(b=>b.onclick=()=>run(db.ref("ads/"+b.dataset.stop).remove()));
    }catch(e){toast(e.message);}
  }
  function directory() {
    const rows=featured(Object.entries(allListings).filter(([id,x])=>x.status==="approved"));
    setContent(`<div class="panel"><div class="panel-heading"><div><h3>Approved providers</h3><p>Visit providers directly to learn about their offers.</p></div></div><div class="listing-grid">${rows.length?rows.map(([id,x])=>listingCard(id,x)).join(""):"<div class='empty-state'>No providers have been approved yet.</div>"}</div></div>`);
  }
  function saved(){
    if(!isMember()) return setContent(`<div class="empty-state"><p>Saving your favourite sellers is a VIP benefit.</p><button class="btn btn-primary" data-goto="vip">See VIP plans</button></div>`);
    const rows=Object.entries(allListings).filter(([id,x])=>savedIds[id]&&x.status==="approved");
    setContent(`<div class="listing-grid">${rows.map(([id,x])=>listingCard(id,x)).join("")||"<div class='empty-state'>No saved sellers yet. Tap ☆ on a seller in Browse websites.</div>"}</div>`);
  }
  function myListings(){
    const rows=Object.entries(allListings).filter(([id,x])=>x.uid===currentUser.uid);
    setContent(`<div class="panel-heading"><div><h3>Your submitted websites</h3><p>Track the review status of your submissions.</p></div><button class="btn btn-primary" data-goto="submit">＋ Submit website</button></div><div class="listing-grid">${rows.length?rows.map(([id,x])=>listingCard(id,x)).join(""):"<div class='empty-state'>You have not submitted a website yet.</div>"}</div>`);bindGoto();
  }
  function submit(){
    setContent(`<div class="form-panel"><div class="eyebrow">SELLER APPLICATION</div><h2>Submit your data-selling website</h2><p>Your listing will be reviewed by the DataHub GH owner before it appears publicly.</p><form id="listingForm" class="stack-form">
      <label>Website or business name<input name="websiteName" required maxlength="70" placeholder="e.g. Example Data Store"></label>
      <label>Website URL<input name="websiteUrl" type="url" required placeholder="https://example.com"></label>
      <label>Extra links (optional, one per line, up to 5)<textarea name="links" rows="3" placeholder="https://wa.me/233..."></textarea></label>
      <label>Short description<textarea name="description" required maxlength="500" rows="4" placeholder="Describe your website and what customers can find there."></textarea></label>
      <label>Networks supported<select name="networks" multiple size="4"><option>MTN</option><option>Telecel</option><option>AT</option><option>Multiple</option></select><small>On a phone, tap to select. You can select more than one on a computer using Ctrl/Command.</small></label>
      <label>Price information (optional)<input name="priceInfo" maxlength="100" placeholder="e.g. See current bundles on our website"></label>
      <button class="btn btn-primary">Send for approval</button><p class="form-message" id="listingMessage"></p>
    </form></div>`);
    if(isOwner()){$("pageTitle").textContent="Add website";const p=$("workspaceContent").querySelector(".form-panel");p.querySelector(".eyebrow").textContent="OWNER";p.querySelector("h2").textContent="Add a website to the directory";p.querySelector("p").textContent="It appears publicly as soon as you save it.";p.querySelector("button.btn-primary").textContent="Publish website";}
    $("listingForm").addEventListener("submit", async e=>{
      e.preventDefault();if(!isOwner()&&profile.role==="customer"){try{await db.ref("users/"+currentUser.uid+"/role").set("seller");profile.role="seller";}catch(err){toast(err.message);return;}} const f=new FormData(e.target), url=safeUrl(f.get("websiteUrl"));
      if(!url){$("listingMessage").textContent="Please enter a valid http or https website address.";return;}
      const id=db.ref("sellerListings").push().key;
      const networks=[...e.target.networks.selectedOptions].map(o=>o.value);
      const item={uid:currentUser.uid,sellerName:profile.name||"",sellerEmail:currentUser.email,websiteName:String(f.get("websiteName")).trim(),websiteUrl:url,links:String(f.get("links")||"").split("\n").map(l=>safeUrl(l.trim())).filter(Boolean).slice(0,5),description:String(f.get("description")).trim(),networks,priceInfo:String(f.get("priceInfo")||"").trim(),status:isOwner()?"approved":"pending",createdAt:Date.now()};
      try{await db.ref("sellerListings/"+id).set(item);$("listingMessage").textContent=isOwner()?"Added. It is now public.":"Submitted. Your website will appear after owner approval.";e.target.reset();toast(isOwner()?"Website added.":"Website submitted for review.");}
      catch(err){$("listingMessage").textContent="Could not submit: "+err.message;}
    });
  }
  function plans(){
    if(isOwner()) return members();
    db.ref("users/"+currentUser.uid).once("value").then(x=>{const u=x.val();if(u&&(u.plan!==profile.plan||u.price!==profile.price)){profile=u;if(activeTab==="plans")renderTab("plans");}});
    const plan=profile.plan||"Free trial";
    setContent(`<div class="welcome-panel"><div><div class="eyebrow">SELLER MEMBERSHIP</div><h2>Your current plan: ${esc(plan)}</h2><p>Seller subscription fees are arranged directly with the DataHub GH administrator. Listings remain subject to approval.</p></div><span class="welcome-icon">◇</span></div><div class="panel"><h3>Request a seller plan or renewal</h3><p>Paid plan: GH₵${esc(profile.price??siteCfg.planPrice??"ask admin")}. Sponsored ad (30 days): GH₵${esc(siteCfg.adPrice??"ask admin")}.</p><p>Send an email to the administrator. You will receive payment instructions privately. Your plan is updated only after the administrator confirms receipt.</p><a class="btn btn-primary" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("DataHub GH seller plan request")}&body=${encodeURIComponent("Hello DataHub GH Admin,\n\nI would like to request or renew my seller plan.\nMy account email: "+currentUser.email+"\nMy current plan: "+plan+"\n\nThank you.")}">Email to request plan</a><p class="muted small">Manual MoMo verification. No online payment is collected by this website.</p></div>`);
  }
  function addPayButtons(){
    const box=document.createElement("div"); box.className="panel";
    const items=[["Seller plan","Paid plan",profile.price??siteCfg.planPrice],["Ad","Sponsored ad, 30 days",siteCfg.adPrice]];
    box.innerHTML=`<h3>Buy a plan or ad</h3><p>Choose one, then message us on WhatsApp to arrange payment.</p><div class="quick-actions">${items.map(([t,l,p],i)=>p>0?`<button class="btn btn-primary" data-buy="${i}">${l}: GH₵${esc(p)}</button>`:"").join("")||"<p>Prices have not been set yet.</p>"}</div><div id="payStep"></div>`;
    $("workspaceContent").prepend(box);
    box.querySelectorAll("[data-buy]").forEach(btn=>btn.onclick=async()=>{
      const [type,label,price]=items[btn.dataset.buy];
      const num=String(siteCfg.whatsapp||"").replace(/\D/g,"").replace(/^0/,"233");
      if(!num){toast("The admin has not added a WhatsApp number yet.");return;}
      const text=`Hello DataHub GH, I want to buy: ${label} (GH₵${price}). My account email is ${currentUser.email}. How do I pay?`;
      $("payStep").innerHTML=`<p><b>Almost done.</b> Text us on WhatsApp for how to pay.</p><a class="btn btn-primary" target="_blank" rel="noopener" href="https://wa.me/${num}?text=${encodeURIComponent(text)}">💬 Message us on WhatsApp</a>`;
      btn.disabled=true;
      try{await db.ref("paymentRequests").push({uid:currentUser.uid,email:currentUser.email,type,plan:"Paid plan",note:`${label}, GH₵${price}, pays via WhatsApp`,createdAt:Date.now(),status:"pending"});}
      catch(e){btn.disabled=false;toast(e.message);}
    });
  }
  async function dashboardExtras(){
    const box=document.createElement("div"); $("workspaceContent").prepend(box);
    let clicks={}; try{clicks=(await db.ref("clicks").once("value")).val()||{};}catch(e){}
    const all=Object.entries(allListings), mine=all.filter(([id,x])=>x.uid===currentUser.uid);
    const sum=rows=>rows.reduce((n,[id])=>n+(clicks[id]||0),0);
    const stats=[["Websites live",all.filter(([i,x])=>x.status==="approved").length],isOwner()?["Waiting for approval",all.filter(([i,x])=>x.status==="pending").length]:["My websites",mine.length],isOwner()?["Total visits sent",sum(all)]:["Visits to my websites",sum(mine)]];
    box.innerHTML=`${siteCfg.announcement?`<div class="announce">📢 ${esc(siteCfg.announcement)}</div>`:""}<div class="metric-grid">${stats.map(([l,v])=>`<div class="metric"><span>${l}</span><b>${v}</b></div>`).join("")}</div>${isOwner()?`<div class="panel stack-form"><label>Announcement to all users<textarea id="annText" maxlength="200">${esc(siteCfg.announcement||"")}</textarea></label><button class="btn btn-primary" id="annSave">Post announcement</button></div>`:""}`;
    const save=box.querySelector("#annSave");
    if(save) save.onclick=async()=>{try{await db.ref("settings/announcement").set(box.querySelector("#annText").value.trim()||null);toast("Announcement saved.");}catch(e){toast(e.message);}};
  }
  document.addEventListener("click",e=>{
    const a=e.target.closest(".listing-card a, a.ad"); if(!a||!currentUser) return;
    const hit=Object.entries(allListings).find(([id,x])=>safeUrl(x.websiteUrl)===a.href);
    if(hit) db.ref("clicks/"+hit[0]).set(firebase.database.ServerValue.increment(1)).catch(()=>{});
  });
  function vip(){
    if(isOwner()) return vipRequests();
    const uid=currentUser.uid;
    const live=Object.values(allListings).some(x=>x.uid===uid&&x.status==="approved");
    const buttons=seller=>`<div class="quick-actions">${Object.entries(VIP_PLANS).filter(([id,p])=>!!p.seller===seller).map(([id,p])=>`<button class="btn btn-primary" data-vip="${id}">${p.name.replace(/^\w+ /,"")}: GH₵${p.price}</button>`).join("")}</div>`;
    const status=[member?.until>Date.now()?`Customer VIP until ${dateText(member.until)}`:"",isVip(uid)?`Seller VIP until ${dateText(vips[uid].until)}`:""].filter(Boolean).join(" · ");
    setContent(`<div class="welcome-panel"><div><h2>VIP membership</h2><p>${status||"Choose a plan below. WhatsApp opens so you can get payment details."}</p></div><span class="welcome-icon">👑</span></div><div id="vipStep"></div><div id="deals"></div><div class="panel"><h3>For customers</h3><p>See VIP deals, save your favourite sellers and browse without ads.</p>${buttons(false)}</div><div class="panel"><h3>For sellers</h3><p>Your website goes to the top with a 👑 badge. Includes all customer benefits.</p>${live?buttons(true):`<p>You need an approved website first.</p><button class="btn btn-outline" data-goto="submit">Add my website</button>`}</div>`);
    if(isMember()) db.ref("vipDeals/text").once("value").then(x=>{const d=$("deals");if(d&&x.val())d.innerHTML=`<div class="panel"><h3>🔥 VIP deals</h3><p style="white-space:pre-wrap">${esc(x.val())}</p></div>`;}).catch(()=>{});
    const all=document.querySelectorAll("[data-vip]");
    all.forEach(btn=>btn.onclick=async()=>{
      const id=btn.dataset.vip, p=VIP_PLANS[id];
      const num=String(siteCfg.whatsapp||"").replace(/\D/g,"").replace(/^0/,"233");
      const text=`Hello DataHub GH, I want ${p.name} (GH₵${p.price}). My account email is ${currentUser.email}. Please send me payment details.`;
      const url=num?`https://wa.me/${num}?text=${encodeURIComponent(text)}`:`mailto:${SUPPORT_EMAIL}?subject=VIP%20payment&body=${encodeURIComponent(text)}`;
      window.open(url,"_blank","noopener"); // must run straight from the tap, or phones block it
      all.forEach(b=>b.disabled=true);
      const link=`<a class="btn btn-primary" target="_blank" rel="noopener" href="${url}">${num?"💬 Open WhatsApp":"Email the admin"}</a>`;
      try{
        await db.ref("paymentRequests").push({uid,email:currentUser.email,type:"VIP",plan:id,createdAt:Date.now(),status:"pending"});
        $("vipStep").innerHTML=`<div class="panel"><p><b>Request sent.</b> Send the message to get payment details. VIP starts after approval.</p>${link}</div>`;
      }catch(e){all.forEach(b=>b.disabled=false);toast("Request not saved: "+e.message);}
      $("vipStep")?.scrollIntoView({block:"center"});
    });
  }
  async function vipRequests(){
    if(!isOwner()) return overview();
    try{
      const [r,v,u,m,d]=await Promise.all(["paymentRequests","vipSellers","users","vipMembers","vipDeals"].map(async p=>(await db.ref(p).once("value")).val()||{}));
      if(activeTab!=="vipRequests"&&activeTab!=="vip") return;
      const waiting=Object.entries(r).filter(([id,x])=>x.type==="VIP"&&x.status==="pending"&&VIP_PLANS[x.plan]);
      const running=[["vipSellers",v],["vipMembers",m]].flatMap(([node,o])=>Object.entries(o).filter(([uid,x])=>x.until>Date.now()).map(([uid,x])=>[uid,x,node]));
      setContent(`<div class="panel"><h3>Waiting VIP requests</h3><p>Check that the money is in your MoMo account before you approve.</p><div class="admin-list">${waiting.map(([id,x])=>`<div class="admin-row"><div><b>${esc(x.email)}</b><p>${VIP_PLANS[x.plan].name}, GH₵${VIP_PLANS[x.plan].price} · ${dateText(x.createdAt)}</p></div><div class="row-actions"><button class="btn btn-primary" data-vok="${esc(id)}">Approve</button><button class="btn btn-outline" data-vno="${esc(id)}">Reject</button></div></div>`).join("")||"<p>Nothing waiting.</p>"}</div></div><div class="panel"><h3>Active VIP members</h3><div class="admin-list">${running.map(([uid,x,node])=>`<div class="admin-row"><div><b>${esc(u[uid]?.email||uid)}</b><p>${node==="vipSellers"?"Seller":"Customer"} · until ${dateText(x.until)}</p></div><div class="row-actions"><button class="btn btn-outline" data-vstop="${node}/${esc(uid)}">Remove VIP</button></div></div>`).join("")||"<p>No VIP members yet.</p>"}</div></div><div class="panel stack-form"><label>VIP deals (only VIP members see this)<textarea id="dealText" rows="4" maxlength="600">${esc(d.text||"")}</textarea></label><button class="btn btn-primary" id="dealSave">Save deals</button></div>`);
      $("dealSave").onclick=()=>db.ref("vipDeals/text").set($("dealText").value.trim()||null).then(()=>toast("Deals saved.")).catch(e=>toast(e.message));
      const run=async(p,msg)=>{try{await p;toast(msg);vipRequests();}catch(e){toast(e.message);}};
      document.querySelectorAll("[data-vok]").forEach(b=>b.onclick=()=>{
        const id=b.dataset.vok, x=r[id], p=VIP_PLANS[x.plan];
        if(!confirm(`Has GH₵${p.price} arrived in your MoMo account?`))return;
        b.disabled=true;
        const node=p.seller?"vipSellers":"vipMembers";
        const until=Math.max(Date.now(),(p.seller?v:m)[x.uid]?.until||0)+p.days*864e5; // renewals add on
        run(db.ref().update({[`paymentRequests/${id}/status`]:"approved",[`${node}/${x.uid}`]:{plan:x.plan,until}}),"VIP approved.");
      });
      document.querySelectorAll("[data-vno]").forEach(b=>b.onclick=()=>run(db.ref(`paymentRequests/${b.dataset.vno}/status`).set("rejected"),"Request rejected."));
      document.querySelectorAll("[data-vstop]").forEach(b=>b.onclick=()=>{if(confirm("Remove VIP from this seller?"))run(db.ref(b.dataset.vstop).remove(),"VIP removed.");});
    }catch(e){setContent(`<div class="empty-state">Could not load VIP requests: ${esc(e.message)}</div>`);}
  }
  function contact(){
    setContent(`<div class="form-panel"><div class="eyebrow">SUPPORT</div><h2>Contact DataHub GH</h2><p>For seller plans, VIP, advertising, account help or general questions, contact the administrator.</p><a class="btn btn-primary" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("DataHub GH support request")}&body=${encodeURIComponent("Hello DataHub GH Admin,\n\nMy account email: "+currentUser.email+"\n\nMy message:\n")}">Email support</a><p class="muted small">Support email: ${SUPPORT_EMAIL}</p></div>`);
  }
  async function listings(){
    const rows=Object.entries(allListings);
    setContent(`<div class="panel-heading"><div><h3>Provider directory management</h3><p>Approve, review or remove submitted listings.</p></div></div><div class="admin-list">${rows.length?rows.map(([id,x])=>`<div class="admin-row"><div><b>${esc(x.websiteName)}</b><p>${esc(x.sellerEmail||"")} · ${esc((x.networks||[]).join(", "))}</p><a href="${esc(safeUrl(x.websiteUrl))}" target="_blank" rel="noopener">${esc(x.websiteUrl)}</a><span class="status status-${esc(x.status)}">${esc(x.status)}</span></div><div class="row-actions">${x.status!=="approved"?`<button class="btn btn-primary" data-approve="${esc(id)}">Approve</button>`:""}${x.status==="approved"?`<button class="btn btn-outline" data-ad="${esc(id)}">${ads[id]?.until>Date.now()?"Stop ad":"Run paid ad (30 days)"}</button>`:""}<button class="btn btn-outline" data-remove="${esc(id)}">Remove</button></div></div>`).join(""):"<div class='empty-state'>No provider submissions yet.</div>"}</div>`);
    $("workspaceContent").querySelectorAll("[data-ad]").forEach(b=>b.onclick=async()=>{const id=b.dataset.ad,on=ads[id]?.until>Date.now();if(!on&&!confirm("Have you received the ad payment?"))return;try{await db.ref("ads/"+id).set(on?null:{until:Date.now()+30*864e5});}catch(e){toast(e.message);}});
    $("workspaceContent").querySelectorAll("[data-approve]").forEach(b=>b.onclick=async()=>{try{await db.ref("sellerListings/"+b.dataset.approve+"/status").set("approved");toast("Listing approved and now public.");}catch(e){toast(e.message);}});
    $("workspaceContent").querySelectorAll("[data-remove]").forEach(b=>b.onclick=async()=>{if(confirm("Remove this listing?"))try{await db.ref("sellerListings/"+b.dataset.remove).remove();toast("Listing removed.");}catch(e){toast(e.message);}});
  }
  async function applications(){ listings(); $("pageTitle").textContent="Seller applications"; }
  async function members(){
    try{const rows=(await db.ref("users").once("value")).val()||{};
      setContent(`<div class="panel"><h3>Prices (GH₵)</h3><div class="row-actions">Paid plan <input class="price" id="planPrice" type="number" min="0" value="${esc(siteCfg.planPrice??"")}"> Ad, 30 days <input class="price" id="adPrice" type="number" min="0" value="${esc(siteCfg.adPrice??"")}">WhatsApp number <input class="price" id="waNumber" type="tel" placeholder="024..." value="${esc(siteCfg.whatsapp??"")}"><button class="btn btn-primary" id="savePrices">Save</button></div></div><div class="panel"><h3>Members and seller plans</h3><div class="admin-list">${Object.entries(rows).map(([uid,u])=>`<div class="admin-row"><div><b>${esc(u.name||"Member")}</b><p>${esc(u.email)} · ${esc(u.role)} · ${esc(u.plan||"Free trial")}</p></div>${u.role==="seller"?`<div class="row-actions"><input class="price" type="number" min="0" placeholder="Own price" value="${esc(u.price??"")}" data-price="${esc(uid)}"><button class="btn btn-outline" data-plan="Free trial" data-uid="${esc(uid)}">Put on free</button><button class="btn btn-primary" data-plan="Paid plan" data-uid="${esc(uid)}">Put on paid</button>${paid[uid]==="pending"?`<button class="btn btn-primary" data-paid="${esc(uid)}">Approve payment</button>`:paid[uid]==="active"?"<span class='status status-approved'>Payment approved</span>":""}</div>`:""}</div>`).join("")}</div></div>`);
      const run=async(p,msg)=>{try{await p;toast(msg);}catch(e){toast(e.message);}};
      const num=v=>v===""?null:Number(v);
      $("savePrices").onclick=()=>run(db.ref("settings").update({planPrice:num($("planPrice").value),adPrice:num($("adPrice").value),whatsapp:$("waNumber").value.trim()||null}),"Prices saved.");
      document.querySelectorAll("[data-price]").forEach(i=>i.onchange=()=>run(db.ref(`users/${i.dataset.price}/price`).set(num(i.value)),"Seller price saved."));
      document.querySelectorAll("[data-paid]").forEach(b=>b.onclick=async()=>{if(!confirm("Has the money arrived in your MoMo account?"))return;await run(db.ref("paid/"+b.dataset.paid).set("active"),"Payment approved.");members();});
      document.querySelectorAll("[data-plan]").forEach(b=>b.onclick=async()=>{await run(db.ref().update({[`users/${b.dataset.uid}/plan`]:b.dataset.plan,[`paid/${b.dataset.uid}`]:b.dataset.plan==="Paid plan"?"pending":null}),"Plan updated.");members();});
    }catch(e){setContent(`<div class="empty-state">Could not load members: ${esc(e.message)}</div>`);}
  }
  async function requests(){
    try{const s=await db.ref("paymentRequests").once("value"), rows=Object.fromEntries(Object.entries(s.val()||{}).filter(([i,x])=>x.type!=="VIP"));setContent(`<div class="panel"><h3>Manual payment requests</h3><p>Confirm the money is in your MoMo account before approving. Do not approve based only on a screenshot.</p><div class="admin-list">${Object.entries(rows).map(([id,r])=>`<div class="admin-row"><div><b>${esc(r.type||"Membership request")}</b><p>${esc(r.email||"")} · ${esc(r.note||"")} · ${dateText(r.createdAt)}</p><span class="status status-${esc(r.status)}">${esc(r.status)}</span></div><div class="row-actions">${r.status!=="approved"?`<button class="btn btn-primary" data-pay-approve="${esc(id)}">Confirm & approve</button>`:""}<button class="btn btn-outline" data-pay-reject="${esc(id)}">Reject</button></div></div>`).join("")||"<div class='empty-state'>No payment requests.</div>"}</div></div>`);
      $("workspaceContent").querySelectorAll("[data-pay-approve]").forEach(b=>b.onclick=async()=>{const r=rows[b.dataset.payApprove];if(!confirm("Have you independently confirmed the money arrived in your MoMo account?"))return;try{await db.ref("paymentRequests/"+b.dataset.payApprove+"/status").set("approved");if(r.uid && r.type==="VIP")await db.ref("users/"+r.uid+"/vip").set(true);if(r.uid && r.type==="Seller plan")await db.ref("users/"+r.uid+"/plan").set(r.plan||"Active seller plan");if(r.uid && r.type==="Seller plan")await db.ref("paid/"+r.uid).set("active");toast("Request approved.");}catch(e){toast(e.message);}});
      $("workspaceContent").querySelectorAll("[data-pay-reject]").forEach(b=>b.onclick=async()=>{try{await db.ref("paymentRequests/"+b.dataset.payReject+"/status").set("rejected");toast("Request rejected.");}catch(e){toast(e.message);}});
    }catch(e){setContent(`<div class="empty-state">Could not load requests: ${esc(e.message)}</div>`);}
  }
  function settings(){setContent(`<div class="panel"><h3>Owner settings</h3><p>Owner email: ${esc(currentUser.email)}</p><p>Owner access is restricted by your Firebase UID in the Realtime Database rules.</p><p>Support contact: ${SUPPORT_EMAIL}</p></div>`);}

  function bindGoto(){ $("workspaceContent").querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>renderTab(b.dataset.goto))); }

  // Seller plan / VIP request record. User emails admin first; admin can also create a request record manually later.
  function showAuth(mode){authMode=mode;$("authModal").classList.remove("hidden");$("authTitle").textContent=mode==="signup"?"Create your account":"Welcome back";$("authSubtitle").textContent=mode==="signup"?"Choose how you want to use the directory.":"Log in to your DataHub GH account.";$("nameLabel").classList.toggle("hidden",mode!=="signup");$("roleLabel").classList.toggle("hidden",mode!=="signup");$("authSubmit").textContent=mode==="signup"?"Create account":"Log in";$("switchText").textContent=mode==="signup"?"Already have an account?":"New to DataHub GH?";$("authSwitch").textContent=mode==="signup"?"Log in":"Create account";$("authMessage").textContent="";}
  $("loginOpen").onclick=()=>showAuth("login");$("signupOpen").onclick=()=>showAuth("signup");$("heroSeller").onclick=()=>{showAuth("signup");$("authRole").value="seller";};
  $("authClose").onclick=()=>$("authModal").classList.add("hidden");
  $("authModal").onclick=e=>{if(e.target===$("authModal"))$("authModal").classList.add("hidden");};
  $("authSwitch").onclick=()=>showAuth(authMode==="signup"?"login":"signup");
  $("authForm").onsubmit=async e=>{
    e.preventDefault(); if(!auth){$("authMessage").textContent="Firebase is not configured. Update firebase-config.js first.";return;}
    const email=$("authEmail").value.trim(), password=$("authPassword").value, name=$("authName").value.trim(), role=$("authRole").value;
    $("authSubmit").disabled=true;
    try{
      if(authMode==="signup"){
        signingUp=true;
        const cred=await auth.createUserWithEmailAndPassword(email,password);
        await db.ref("users/"+cred.user.uid).set({name,email,role,createdAt:Date.now(),status:"active",plan:"Free trial",vip:false});
        await loadProfile(cred.user);
      }else await auth.signInWithEmailAndPassword(email,password);
      $("authModal").classList.add("hidden");
    }catch(err){$("authMessage").textContent=err.message;}
    finally{signingUp=false;$("authSubmit").disabled=false;}
  };
  document.addEventListener("keydown",e=>{if(e.key==="/"&&!currentUser&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();$("publicSearch").focus();}});
  $("logoutBtn").onclick=async()=>{try{await db.ref("presence/"+currentUser.uid).set(Date.now());}catch(e){}presenceFor=null;db.ref(".info/connected").off();auth.signOut();};
  $("workspaceContent").addEventListener("click",e=>{const f=e.target.closest("[data-save]");if(f){const id=f.dataset.save;return db.ref(`saved/${currentUser.uid}/${id}`).set(savedIds[id]?null:true).catch(x=>toast(x.message));}const c=e.target.closest("[data-chat]");if(c)return openChat(c.dataset.chat,c.dataset.name);const b=e.target.closest("[data-goto]");if(b)renderTab(b.dataset.goto);});
  $("brandHome").onclick=e=>{if(currentUser){e.preventDefault();renderTab("overview");}};
})();

/* moving network background */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.id = "fx"; document.body.prepend(c);
  const size = () => { c.width = innerWidth; c.height = innerHeight; };
  addEventListener("resize", size); size();
  const dots = Array.from({length: innerWidth < 650 ? 35 : 80}, () => ({x:Math.random()*c.width, y:Math.random()*c.height, a:(Math.random()-.5)*.6, b:(Math.random()-.5)*.6}));
  (function tick() {
    g.clearRect(0,0,c.width,c.height);
    dots.forEach((p,i) => {
      p.x = (p.x+p.a+c.width)%c.width; p.y = (p.y+p.b+c.height)%c.height;
      g.fillStyle = i%2 ? "#ff7ac6" : "#b78cff"; g.beginPath(); g.arc(p.x,p.y,2,0,7); g.fill();
      for (const q of dots.slice(i+1)) { const d = Math.hypot(p.x-q.x,p.y-q.y); if (d<120) { g.strokeStyle = `rgba(183,140,255,${(1-d/120)*.35})`; g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.stroke(); } }
    });
    requestAnimationFrame(tick);
  })();
})();

/* Home and Sign out buttons in place of the sidebar */
(() => {
  const bar = document.querySelector(".top-user");
  [["⌂ Home", () => document.querySelector('#sideNav [data-tab="overview"]')?.click()], ["Sign out", () => document.getElementById("logoutBtn").click()]].forEach(([label, run]) => {
    const b = document.createElement("button"); b.className = "btn btn-outline"; b.textContent = label; b.onclick = run; bar.append(b);
  });
})();

document.querySelectorAll("[data-join]").forEach(b => b.onclick = () => document.getElementById(b.dataset.join).click());

/* install as an app */
(() => {
  if (matchMedia("(display-mode: standalone)").matches) return;
  let prompt = null;
  const b = document.createElement("button");
  b.className = "btn btn-primary install"; b.textContent = "⬇ Get the app"; document.body.append(b);
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); prompt = e; });
  addEventListener("appinstalled", () => b.remove());
  b.onclick = () => {
    if (prompt) { prompt.prompt(); prompt = null; return; }
    const t = document.getElementById("toast");
    t.textContent = "Open your browser menu and choose “Install app” or “Add to Home screen”.";
    t.classList.remove("hidden"); setTimeout(() => t.classList.add("hidden"), 6000);
  };
})();
