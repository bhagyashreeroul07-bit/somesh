import { auth, db, storage, ADMIN_EMAILS } from "./firebase-config.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, addDoc, getDocs, getDoc, doc, updateDoc, deleteDoc, query, orderBy, serverTimestamp, where, onSnapshot, setDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
let currentUser = null;
let currentUserRole = "student";
let allItems = [];
let editingId = null;
let claimItemId = null;
let claimItemName = "";
let authMode = "login";
let globalSearch = "";
window.toast = (m)=>{ let t=document.getElementById('toast'); t.textContent=m; t.style.display='block'; setTimeout(()=>t.style.display='none',3500); };
window.showPage = (p)=>{ document.querySelectorAll('.page').forEach(e=>e.classList.remove('active')); document.getElementById('page-'+p).classList.add('active'); document.getElementById('navLinks').classList.remove('open'); if(p==='lost') loadItems('Lost'); if(p==='found') loadItems('Found'); if(p==='home') loadItems(); if(p==='my') loadMyReports(); if(p==='claims') loadMyClaims(); if(p==='admin') loadAdmin(); window.scrollTo(0,0); };
window.goReport = (type)=>{ if(!currentUser) return (toast('Please Login first'), showPage('auth')); document.getElementById('rType').value=type; showPage('report'); };
window.applySearch = (v)=>{ globalSearch=v; loadItems(); };
window.switchAuth = (mode)=>{ authMode=mode; document.getElementById('authTitle').textContent = mode==='login'?'Student Login':'Student Registration'; document.getElementById('authBtn').textContent = mode==='login'?'Login':'Register'; document.getElementById('regNameField').classList.toggle('hidden', mode==='login'); document.getElementById('tabLogin').classList.toggle('active', mode==='login'); document.getElementById('tabReg').classList.toggle('active', mode==='register'); };
window.closeClaim = ()=> document.getElementById('claimModal').classList.add('hidden');
window.cancelEdit = ()=>{ editingId=null; document.getElementById('reportTitle').textContent='Report Lost / Found Item'; document.getElementById('reportBtn').textContent='Submit Report'; document.getElementById('cancelEditBtn').classList.add('hidden'); document.querySelector('#page-report form').reset(); };
onAuthStateChanged(auth, async (user)=>{
  currentUser = user;
  document.getElementById('firebaseStatus').textContent = user ? `Connected ✅ Logged in as ${user.email}` : `Connected ✅ Firebase Ready - Please Login`;
  if(user){
    try{ let snap = await getDoc(doc(db,'users',user.uid)); currentUserRole = snap.exists() ? (snap.data().role || 'student') : 'student'; }catch(e){ currentUserRole='student'; }
    document.getElementById('userDisplay').textContent = 'Hi, ' + (user.displayName || user.email.split('@')[0]) + (currentUserRole==='admin' ? ' (Admin)' : '');
    document.getElementById('loginBtn').classList.add('hidden');
    document.getElementById('logoutBtn').classList.remove('hidden');
  } else {
    currentUserRole='student';
    document.getElementById('userDisplay').textContent='';
    document.getElementById('loginBtn').classList.remove('hidden');
    document.getElementById('logoutBtn').classList.add('hidden');
  }
  loadItems();
});
window.handleAuth = async (e)=>{
  e.preventDefault();
  let email=document.getElementById('authEmail').value.trim().toLowerCase();
  let pass=document.getElementById('authPass').value;
  let btn=document.getElementById('authBtn'); btn.disabled=true; btn.textContent='Please wait...';
  try{
    if(authMode==='register'){
      let name=document.getElementById('authName').value.trim();
      if(!name) throw new Error('Enter your full name');
      if(pass.length<6) throw new Error('Password must be 6+ chars');
      let cred = await createUserWithEmailAndPassword(auth,email,pass);
      let role = ADMIN_EMAILS.includes(email) ? 'admin' : 'student';
      await setDoc(doc(db,'users',cred.user.uid), {name, email, role, createdAt: serverTimestamp()});
      toast('Registered successfully! Welcome '+name);
      switchAuth('login');
    } else {
      await signInWithEmailAndPassword(auth,email,pass);
      toast('Login successful');
      showPage('home');
    }
  }catch(err){ toast('Error: '+err.message); document.getElementById('authMsg').textContent = err.message; }
  btn.disabled=false; btn.textContent = authMode==='login'?'Login':'Register';
};
window.handleLogout = async ()=>{ await signOut(auth); toast('Logged out'); showPage('home'); };
function listenItems(){
  const q = query(collection(db,'items'), orderBy('createdAt','desc'));
  onSnapshot(q, (snap)=>{
    allItems = snap.docs.map(d=>({id:d.id, ...d.data()}));
    loadItems();
  }, (err)=>{ toast('Firestore error: '+err.message); });
}
window.loadItems = (typeFilter='', search='', catFilter='All')=>{
  let list = allItems.filter(i=> i.status==='Approved');
  if(typeFilter) list = list.filter(i=>i.type===typeFilter);
  let q = search || globalSearch || '';
  if(q) list = list.filter(i=> i.name.toLowerCase().includes(q.toLowerCase()) || (i.desc||'').toLowerCase().includes(q.toLowerCase()));
  let cat = catFilter;
  if(!typeFilter && document.getElementById('homeCat')) cat = document.getElementById('homeCat').value;
  if(cat && cat!=='All') list = list.filter(i=>i.category===cat);
  document.getElementById('statTotal').textContent = allItems.filter(i=>i.status!=='Rejected').length;
  document.getElementById('statLost').textContent = allItems.filter(i=>i.type==='Lost' && i.status!=='Rejected').length;
  document.getElementById('statFound').textContent = allItems.filter(i=>i.type==='Found' && i.status!=='Rejected').length;
  document.getElementById('statReturned').textContent = allItems.filter(i=>i.status==='Returned').length;
  document.getElementById('homeGrid').innerHTML = list.slice(0,9).map(i=>cardHTML(i)).join('') || '<p>No approved items yet.</p>';
  let lostList = allItems.filter(i=>i.type==='Lost' && i.status==='Approved');
  let foundList = allItems.filter(i=>i.type==='Found' && i.status==='Approved');
  if(typeFilter==='Lost' && search) lostList = lostList.filter(i=>i.name.toLowerCase().includes(search.toLowerCase()));
  if(typeFilter==='Found' && search) foundList = foundList.filter(i=>i.name.toLowerCase().includes(search.toLowerCase()));
  document.getElementById('lostGrid').innerHTML = lostList.map(i=>cardHTML(i)).join('') || '<p>No lost items.</p>';
  document.getElementById('foundGrid').innerHTML = foundList.map(i=>cardHTML(i)).join('') || '<p>No found items.</p>';
};
function cardHTML(it){
  let isMine = currentUser && it.ownerUid===currentUser.uid;
  return `<div class="card"><img src="${it.imageUrl || 'https://via.placeholder.com/600x300?text=No+Image'}" onerror="this.src='https://via.placeholder.com/600x300?text=No+Image'"><div class="card-body"><span class="badge ${it.type}">${it.type}</span> <span class="badge ${it.status}">${it.status}</span><h3>${escapeHtml(it.name)}</h3><p class="muted">${it.category} • ${it.date}</p><p style="margin:8px 0">${escapeHtml(it.desc)}</p><p class="muted">📍 ${escapeHtml(it.location)} • 👤 ${escapeHtml(it.ownerName||'Student')} (Contact Hidden)</p><div class="card-actions"><button class="btn-primary" onclick="openClaim('${it.id}','${escapeHtml(it.name)}')">Claim This Item</button>${isMine?`<button class="btn-outline" onclick="startEdit('${it.id}')">Edit</button><button class="btn-danger" onclick="deleteMyItem('${it.id}')">Delete</button>`:''}</div></div></div>`;
}
function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
window.submitReport = async (e)=>{
  e.preventDefault();
  if(!currentUser) return (toast('Please Login first'), showPage('auth'));
  let name=document.getElementById('rName').value.trim();
  let desc=document.getElementById('rDesc').value.trim();
  let date=document.getElementById('rDate').value;
  let loc=document.getElementById('rLocation').value.trim();
  if(name.length<3) return toast('Item name min 3 letters');
  if(desc.length<10) return toast('Description min 10 letters');
  if(/(\b\d{10}\b)/.test(desc) || /(\b\d{10}\b)/.test(loc)) return toast('Do NOT write phone number!');
  if(!date) return toast('Select date');
  if(!loc) return toast('Enter general location');
  let btn=document.getElementById('reportBtn'); btn.disabled=true; btn.textContent='Uploading... Please wait';
  try{
    let imageUrl = '';
    let file = document.getElementById('rImage').files[0];
    if(file){
      if(file.size > 2*1024*1024) throw new Error('Image must be < 2MB');
      if(!file.type.startsWith('image/')) throw new Error('Only image files allowed');
      let storageRef = ref(storage, `items/${currentUser.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      imageUrl = await getDownloadURL(storageRef);
    }
    let data = { name, type: document.getElementById('rType').value, category: document.getElementById('rCategory').value, desc, date, location: loc, ownerUid: currentUser.uid, ownerName: currentUser.displayName || currentUser.email.split('@')[0], ownerEmail: currentUser.email, status: editingId ? undefined : 'Pending', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    if(imageUrl) data.imageUrl = imageUrl;
    if(editingId){
      if(!imageUrl) delete data.imageUrl;
      if(data.status===undefined) delete data.status;
      await updateDoc(doc(db,'items',editingId), data);
      toast('Updated! Admin will review again if needed.');
    } else {
      await addDoc(collection(db,'items'), data);
      toast('Report submitted! Waiting for Admin approval.');
    }
    e.target.reset(); cancelEdit(); showPage('home');
  }catch(err){ toast('Error: '+err.message); }
  btn.disabled=false; btn.textContent='Submit Report';
};
window.startEdit = (id)=>{
  let it = allItems.find(x=>x.id===id);
  if(!it) return;
  if(!currentUser || it.ownerUid!==currentUser.uid) return toast('You can edit only your own report');
  editingId=id;
  document.getElementById('reportTitle').textContent='Edit Report - '+it.name;
  document.getElementById('rName').value=it.name;
  document.getElementById('rType').value=it.type;
  document.getElementById('rCategory').value=it.category;
  document.getElementById('rDesc').value=it.desc;
  document.getElementById('rDate').value=it.date;
  document.getElementById('rLocation').value=it.location;
  document.getElementById('reportBtn').textContent='Save Changes';
  document.getElementById('cancelEditBtn').classList.remove('hidden');
  showPage('report');
};
window.deleteMyItem = async (id)=>{
  let it = allItems.find(x=>x.id===id);
  if(!it || !currentUser || it.ownerUid!==currentUser.uid) return toast('You can delete only your own report');
  if(!confirm('Delete your report?')) return;
  try{ await deleteDoc(doc(db,'items',id)); if(it.imageUrl && it.imageUrl.includes('firebasestorage')){ try{ await deleteObject(ref(storage, it.imageUrl)); }catch(e){} } toast('Deleted'); }catch(e){ toast(e.message); }
};
window.loadMyReports = async ()=>{
  if(!currentUser) return document.getElementById('myGrid').innerHTML='<p>Please Login to see your reports.</p>';
  let mine = allItems.filter(i=>i.ownerUid===currentUser.uid);
  document.getElementById('myGrid').innerHTML = mine.map(i=>cardHTML(i)).join('') || '<p>You have no reports yet.</p>';
};
window.loadMyClaims = async ()=>{
  if(!currentUser) return document.getElementById('myClaims').innerHTML='<p>Please Login.</p>';
  try{
    let snap = await getDocs(query(collection(db,'claims'), where('claimerUid','==',currentUser.uid), orderBy('createdAt','desc')));
    let list = snap.docs.map(d=>({id:d.id, ...d.data()}));
    document.getElementById('myClaims').innerHTML = list.map(c=>`<div class="card" style="padding:16px;margin-bottom:10px"><b>${escapeHtml(c.itemName)}</b> - Status: <b>${c.status}</b><br>Your Proof: ${escapeHtml(c.proof)}<br><small>${c.adminNote||'Admin is reviewing...'}</small></div>`).join('') || '<p>No claims yet.</p>';
  }catch(e){ document.getElementById('myClaims').innerHTML = 'Error: '+e.message; }
};
window.openClaim = (id,name)=>{ if(!currentUser) return (toast('Login to claim'), showPage('auth')); claimItemId=id; claimItemName=name; document.getElementById('claimModal').classList.remove('hidden'); };
window.submitClaim = async ()=>{
  let proof=document.getElementById('claimProof').value.trim();
  if(proof.length<10) return toast('Write at least 10 letters proof');
  if(!currentUser) return toast('Login required');
  try{
    await addDoc(collection(db,'claims'), { itemId: claimItemId, itemName: claimItemName, claimerUid: currentUser.uid, claimerName: currentUser.email, claimerEmail: currentUser.email, proof, status:'Pending', adminNote:'', createdAt: serverTimestamp() });
    toast('Claim submitted! Track it in My Claims page.');
    document.getElementById('claimProof').value=''; closeClaim(); showPage('claims');
  }catch(e){ toast(e.message); }
};
window.loadAdmin = async ()=>{
  if(!currentUser){ document.getElementById('adminGate').innerHTML='<p style="background:#fee2e2;padding:14px;border-radius:10px">Please login as Admin.</p>'; return; }
  if(currentUserRole!=='admin'){ document.getElementById('adminGate').innerHTML='<p style="background:#fee2e2;padding:14px;border-radius:10px">⛔ Access Denied. Only Admin can view this page.</p>'; document.getElementById('adminGrid').innerHTML=''; document.getElementById('adminClaims').innerHTML=''; return; }
  document.getElementById('adminGate').innerHTML='<p style="background:#dcfce7;padding:14px;border-radius:10px">Welcome Admin ✅ You can Approve / Reject / Delete any report.</p>';
  document.getElementById('aPending').textContent='Pending: '+allItems.filter(i=>i.status==='Pending').length;
  document.getElementById('aApproved').textContent='Approved: '+allItems.filter(i=>i.status==='Approved').length;
  document.getElementById('adminGrid').innerHTML = allItems.map(i=>`<div class="card"><img src="${i.imageUrl||'https://via.placeholder.com/600x300?text=No+Image'}"><div class="card-body"><span class="badge ${i.type}">${i.type}</span> <span class="badge ${i.status}">${i.status}</span><h3>${escapeHtml(i.name)}</h3><p class="muted">${i.category} • ${i.date} • 📍 ${escapeHtml(i.location)}</p><p>${escapeHtml(i.desc)}</p><p class="muted">Owner: ${escapeHtml(i.ownerEmail||'')}</p><div class="card-actions"><button class="btn-success" onclick="adminSetStatus('${i.id}','Approved')">Approve</button><button class="btn-danger" onclick="adminSetStatus('${i.id}','Rejected')">Reject</button><button class="btn-success" onclick="adminSetStatus('${i.id}','Returned')">Mark Returned</button><button class="btn-danger" onclick="adminDelete('${i.id}')">Delete</button></div></div></div>`).join('');
  try{
    let snap = await getDocs(query(collection(db,'claims'), orderBy('createdAt','desc')));
    let list = snap.docs.map(d=>({id:d.id, ...d.data()}));
    document.getElementById('aClaims').textContent='Claims: '+list.length;
    document.getElementById('adminClaims').innerHTML = list.map(c=>`<div class="card" style="padding:16px;margin-bottom:10px"><b>${escapeHtml(c.itemName)}</b> - Claimer: ${escapeHtml(c.claimerEmail)} - Status: ${c.status}<br>Proof: ${escapeHtml(c.proof)}<br><button class="btn-success" onclick="adminClaim('${c.id}','Approved')">Approve Claim</button> <button class="btn-danger" onclick="adminClaim('${c.id}','Rejected')">Reject Claim</button></div>`).join('') || '<p>No claims.</p>';
  }catch(e){ document.getElementById('adminClaims').innerHTML=e.message; }
};
window.adminSetStatus = async (id,s)=>{ if(currentUserRole!=='admin') return toast('Admin only'); await updateDoc(doc(db,'items',id), {status:s, updatedAt: serverTimestamp()}); toast('Status: '+s); };
window.adminDelete = async (id)=>{ if(currentUserRole!=='admin') return toast('Admin only'); if(!confirm('Delete this inappropriate report?')) return; await deleteDoc(doc(db,'items',id)); toast('Deleted'); };
window.adminClaim = async (id,s)=>{ if(currentUserRole!=='admin') return toast('Admin only'); let note = s==='Approved' ? 'Approved! Admin will contact you privately to return item.' : 'Rejected! Proof did not match. Try with more details.'; await updateDoc(doc(db,'claims',id), {status:s, adminNote: note}); toast('Claim '+s); loadAdmin(); };
document.getElementById('rImage')?.addEventListener('change', (e)=>{ let f=e.target.files[0]; if(f){ document.getElementById('previewBox').innerHTML = `<img src="${URL.createObjectURL(f)}" style="width:100%;height:160px;object-fit:cover;border-radius:10px;margin-top:10px">`; }});
document.getElementById('rDate').valueAsDate = new Date();
listenItems();
