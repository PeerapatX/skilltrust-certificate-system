const STORE_KEY = 'skilltrust-live-v2';
const CONTRACT_ADDRESS = '0x13B2429750b59aB92fA282354E318000C068774d';
const SEPOLIA_CHAIN_ID = '0xaa36a7';
const SEPOLIA_RPC = 'https://ethereum-sepolia-rpc.publicnode.com';
const CONTRACT_ABI = [
  'function register(bytes32 certificateId,bytes32 certificateHash)',
  'function revoke(bytes32 certificateId,bytes32 reasonHash)',
  'function verify(bytes32 certificateId,bytes32 certificateHash) view returns (bool registered,bool valid,uint64 issuedAt)',
  'function getStatus(bytes32 certificateId) view returns (bool registered,bool revoked,uint64 issuedAt)',
  'function owner() view returns (address)',
  'event CertificateRegistered(bytes32 indexed certificateId,bytes32 certificateHash,uint64 issuedAt,address indexed issuer)',
  'event CertificateRevoked(bytes32 indexed certificateId,address indexed revoker,uint64 revokedAt,bytes32 reasonHash)'
];
let provider, signer, registry, walletAddress, ownerAddress;
const readProvider = new ethers.JsonRpcProvider(SEPOLIA_RPC, 11155111, { staticNetwork: true });
const readRegistry = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, readProvider);
let state;
try { state = JSON.parse(localStorage.getItem(STORE_KEY)) || { courses: [], certs: [] }; } catch { state = { courses: [], certs: [] }; }
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials = name => name.trim().split(/\s+/).slice(0,2).map(x => x[0]).join('');
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function canonical(cert) { return JSON.stringify({ id: cert.id, learnerName: cert.learner, courseName: cert.course, issuedAt: cert.issuedAt }); }
function chainId(id) { return ethers.id(id); }
function credentialUrl(cert) {
  const data = btoa(unescape(encodeURIComponent(canonical(cert))));
  return `${location.href.split('#')[0]}#credential=${encodeURIComponent(data)}`;
}
async function sha256(cert) {
  const bytes = new TextEncoder().encode(canonical(cert));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2,'0')).join('');
}
function showToast(text) { const t=$('#toast'); t.textContent=text; t.classList.add('show'); clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>t.classList.remove('show'),2600); }
function dateText(iso) { return new Intl.DateTimeFormat('th-TH',{day:'numeric',month:'short',year:'numeric'}).format(new Date(iso)); }
function render() {
  const valid=state.certs.filter(x=>!x.revoked).length, revoked=state.certs.length-valid;
  $('#stat-total').textContent=state.certs.length; $('#stat-valid').textContent=valid; $('#stat-revoked').textContent=revoked; $('#stat-courses').textContent=state.courses.length; $('#nav-count').textContent=state.certs.length;
  const recent=[...state.certs].sort((a,b)=>b.issuedAt.localeCompare(a.issuedAt)).slice(0,5);
  $('#cert-table').innerHTML=recent.map(c=>`<tr><td><div class="learner"><span class="learner-avatar">${esc(initials(c.learner))}</span><span>${esc(c.learner)}<small>${esc(c.id)}</small></span></div></td><td>${esc(c.course)}</td><td>${dateText(c.issuedAt)}</td><td><span class="badge ${c.revoked?'revoked':'valid'}">${c.revoked?'ถูกเพิกถอน':'ใช้งานอยู่'}</span></td><td><button class="row-menu" data-detail="${esc(c.id)}" aria-label="รายละเอียด">···</button></td></tr>`).join('');
  $('#empty-certs').style.display=recent.length?'none':'flex';
  $('#course-list').innerHTML=state.courses.map((c,i)=>{let count=state.certs.filter(x=>x.course===c.name).length;return `<div class="course-row"><span class="course-symbol ${['','purple','orange'][i%3]}">▤</span><span class="course-info"><b>${esc(c.name)}</b><small>${esc(c.category)}</small></span><span class="course-total">${count}<small>ใบรับรอง</small></span></div>`}).join('');
  const select=$('#cert-form select[name="course"]'); select.innerHTML=state.courses.map(c=>`<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
  $('#new-cert').disabled=false;
  $('#new-cert').title=!walletAddress?'เชื่อมต่อ MetaMask ก่อน':walletAddress.toLowerCase()!==ownerAddress?.toLowerCase()?'ใช้กระเป๋า owner ของ Contract':'ออกใบรับรอง';
}
async function initializeChain() {
  try {
    const code=await readProvider.getCode(CONTRACT_ADDRESS);
    if(code==='0x')throw new Error('ไม่พบ Contract ที่ address นี้บน Sepolia');
    ownerAddress=await readRegistry.owner();
    $('#chain-detail').textContent='เชื่อมต่อ RPC แล้ว';
    for(const cert of state.certs){try{const s=await readRegistry.getStatus(chainId(cert.id));cert.onChain=s.registered;cert.revoked=s.revoked;}catch{}}
    save();render();
  } catch(error) {
    $('#chain-detail').textContent='เชื่อมต่อ RPC ไม่สำเร็จ';
    showToast(error.message||'อ่านข้อมูล Sepolia ไม่สำเร็จ');
  }
}
function openDetail(id){const c=state.certs.find(x=>x.id===id);if(!c)return;const url=credentialUrl(c);
  const canRevoke=!!c.onChain&&!c.revoked&&walletAddress?.toLowerCase()===ownerAddress?.toLowerCase();
  $('#detail-content').innerHTML=`<button class="close" data-close="detail" aria-label="ปิด">×</button><div class="modal-icon">✦</div><div class="eyebrow">DIGITAL CREDENTIAL</div><h2>${esc(c.learner)}</h2><p>${esc(c.course)}</p><div class="detail-grid"><div class="detail-item">รหัสใบรับรอง<b>${esc(c.id)}</b></div><div class="detail-item">วันที่ออก<b>${dateText(c.issuedAt)}</b></div><div class="detail-item">สถานะ<b>${c.revoked?'ถูกเพิกถอน':'ใช้งานอยู่'}</b></div><div class="detail-item">SHA-256 fingerprint<b>${esc(c.hash||'กำลังคำนวณ…')}</b></div></div><div class="qr-section">สแกน QR เพื่อตรวจสอบ<div id="credential-qr"></div></div><div class="detail-actions"><button class="soft-button" data-copy="${esc(c.id)}">คัดลอกรหัส</button>${canRevoke?`<button class="soft-button" data-revoke="${esc(c.id)}">เพิกถอนใบรับรอง</button>`:''}</div>`;
  if(window.QRCode)new QRCode($('#credential-qr'),{text:url,width:150,height:150,correctLevel:QRCode.CorrectLevel.L});
  $('#detail-dialog').showModal();
}
async function verify(input){const result=$('#verify-result');let c, suppliedId=input.trim();try{if(suppliedId.startsWith('{')){const data=JSON.parse(suppliedId);c={id:data.id,learner:data.learnerName,course:data.courseName,issuedAt:data.issuedAt};}else if(suppliedId.startsWith('http')){const u=new URL(suppliedId);if(u.hash.startsWith('#credential=')){const raw=decodeURIComponent(u.hash.slice(12));const data=JSON.parse(decodeURIComponent(escape(atob(raw))));c={id:data.id,learner:data.learnerName,course:data.courseName,issuedAt:data.issuedAt};}}}catch{}
  const id=c?.id||suppliedId;
  if(!/^ST-\d{4}-\d+$/.test(id)){result.innerHTML='<div class="result-card bad">✕ <b>รูปแบบรหัสไม่ถูกต้อง</b><span>กรอกรหัส ST-ปี-เลขลำดับ หรือสแกน QR ใบรับรอง</span></div>';return;}
  try { const idHash=chainId(id);let certificateHash;
    if(c){certificateHash=`0x${await sha256(c)}`;}else{const logs=await readRegistry.queryFilter(readRegistry.filters.CertificateRegistered(idHash),0,'latest');if(logs.length)certificateHash=logs[logs.length-1].args.certificateHash;}
    const [status,check]=await Promise.all([readRegistry.getStatus(idHash),certificateHash?readRegistry.verify(idHash,certificateHash):Promise.resolve([false,false,0])]);
    const ok=status.registered&&check.valid&&!status.revoked;
    const local=state.certs.find(x=>x.id===id);
    if(local){local.revoked=Boolean(status.revoked);local.onChain=Boolean(status.registered);save();render();}
    const label=!status.registered?'ไม่พบใบรับรองบน Sepolia':status.revoked?'ใบรับรองนี้ถูกเพิกถอน':check.valid?'ใบรับรองถูกต้องและใช้งานอยู่':'ข้อมูลใบรับรองไม่ตรงกับ hash บน Blockchain';
    const detail=c?`${esc(c.learner)} · ${esc(c.course)} · ${dateText(c.issuedAt)}`:`รหัส ${esc(id)}`;
    result.innerHTML=`<div class="result-card ${ok?'ok':'bad'}">${ok?'✓':'✕'} <b>${label}</b><span>${detail} · Sepolia</span></div>`;
  } catch(error){result.innerHTML=`<div class="result-card bad">! <b>เชื่อมต่อ Sepolia ไม่สำเร็จ</b><span>${esc(error.shortMessage||error.message||'ตรวจสอบ RPC แล้วลองใหม่')}</span></div>`;}
}
function fileScan(file){if(!file||!window.jsQR){showToast('ไม่สามารถอ่าน QR ได้ในขณะนี้');return;}const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const found=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);if(!found){showToast('ไม่พบ QR Code ในภาพ');return;}try{const u=new URL(found.data);const id=u.hash.startsWith('#verify=')?decodeURIComponent(u.hash.slice(8)):found.data;$('#verify-input').value=id;verify(id);}catch{$('#verify-input').value=found.data;verify(found.data);}};img.onerror=()=>showToast('เปิดไฟล์ภาพไม่สำเร็จ');img.src=URL.createObjectURL(file);}
function startIssuing(){if(!window.ethereum){showToast('ไม่พบ MetaMask ในเบราว์เซอร์นี้ — เปิดเว็บใน Chrome ที่ติดตั้ง MetaMask');return;}if(!signer){showToast('กด “เชื่อมต่อ Wallet” และเลือกกระเป๋า owner ก่อน');return;}if(walletAddress?.toLowerCase()!==ownerAddress?.toLowerCase()){showToast('กระเป๋านี้ไม่มีสิทธิ์ออกใบรับรอง กรุณาใช้ Contract owner');return;}if(!state.courses.length){showToast('เพิ่มหลักสูตรก่อนออกใบรับรอง');$('#course-dialog').showModal();return;}$('#cert-dialog').showModal();}
$('#new-cert').onclick=$('#empty-new').onclick=startIssuing;
$('#add-course').onclick=$('#add-course-bottom').onclick=()=>$('#course-dialog').showModal();
$('#cert-form').addEventListener('submit',async e=>{e.preventDefault();const d=new FormData(e.currentTarget);const c={id:`ST-${new Date().getFullYear()}-${Date.now()}`,learner:d.get('learner').trim(),course:d.get('course'),email:d.get('email').trim(),issuedAt:new Date().toISOString(),hash:'',revoked:false};try{if(!registry||!signer||walletAddress?.toLowerCase()!==ownerAddress?.toLowerCase())throw new Error('ต้องเชื่อมต่อกระเป๋า owner ของ Contract ก่อนออกใบรับรอง');c.hash=await sha256(c);const tx=await registry.register(chainId(c.id),`0x${c.hash}`);showToast('รอการยืนยันธุรกรรมบน Sepolia…');const receipt=await tx.wait();c.transactionHash=receipt.hash;c.onChain=true;state.certs.unshift(c);save();render();$('#cert-dialog').close();e.currentTarget.reset();openDetail(c.id);showToast('ออกใบรับรองและบันทึกบน Sepolia แล้ว');}catch(error){showToast(error.shortMessage||error.message||'ออกใบรับรองไม่สำเร็จ');}});
$('#course-form').addEventListener('submit',e=>{e.preventDefault();const d=new FormData(e.currentTarget),name=d.get('courseName').trim();if(state.courses.some(c=>c.name.toLowerCase()===name.toLowerCase())){showToast('มีหลักสูตรนี้อยู่แล้ว');return;}state.courses.push({id:`c${Date.now()}`,name,category:d.get('category').trim()});save();render();$('#course-dialog').close();e.currentTarget.reset();showToast('เพิ่มหลักสูตรเรียบร้อย');});
$('#cert-table').addEventListener('click',e=>{const b=e.target.closest('[data-detail]');if(b)openDetail(b.dataset.detail);});
$('#detail-content').addEventListener('click',async e=>{const close=e.target.closest('[data-close]');if(close){$('#detail-dialog').close();return;}const copy=e.target.closest('[data-copy]');if(copy){navigator.clipboard?.writeText(copy.dataset.copy).then(()=>showToast('คัดลอกรหัสแล้ว')).catch(()=>showToast(`รหัส: ${copy.dataset.copy}`));return;}const revoke=e.target.closest('[data-revoke]');if(revoke){const reason=prompt('ระบุเหตุผลการเพิกถอน');if(reason===null)return;const c=state.certs.find(x=>x.id===revoke.dataset.revoke);if(!c)return;try{if(!registry||walletAddress?.toLowerCase()!==ownerAddress?.toLowerCase())throw new Error('ต้องเชื่อมต่อกระเป๋า owner ของ Contract ก่อนเพิกถอน');const reasonHash=ethers.keccak256(ethers.toUtf8Bytes(reason||'revoked'));const tx=await registry.revoke(chainId(c.id),reasonHash);showToast('รอการยืนยันการเพิกถอน…');const receipt=await tx.wait();c.revoked=true;c.revokeTxHash=receipt.hash;c.revokeReason=reason;save();render();openDetail(c.id);showToast('เพิกถอนบน Sepolia แล้ว');}catch(error){showToast(error.shortMessage||error.message||'เพิกถอนไม่สำเร็จ');}}});
$('#verify-form').addEventListener('submit',e=>{e.preventDefault();verify($('#verify-input').value);});
$('#scan-button').onclick=()=>$('#qr-file').click();$('#qr-file').onchange=e=>fileScan(e.target.files[0]);
$('#wallet-btn').onclick=async()=>{if(!window.ethereum){showToast('ไม่พบ MetaMask — เปิดเว็บนี้ใน Chrome ที่ติดตั้ง MetaMask');return;}try{provider=new ethers.BrowserProvider(window.ethereum);let network=await provider.getNetwork();if(Number(network.chainId)!==11155111){try{await ethereum.request({method:'wallet_switchEthereumChain',params:[{chainId:SEPOLIA_CHAIN_ID}]});}catch(error){if(error.code===4902)await ethereum.request({method:'wallet_addEthereumChain',params:[{chainId:SEPOLIA_CHAIN_ID,chainName:'Sepolia',nativeCurrency:{name:'Sepolia Ether',symbol:'ETH',decimals:18},rpcUrls:[SEPOLIA_RPC],blockExplorerUrls:['https://sepolia.etherscan.io']}]});else throw error;}provider=new ethers.BrowserProvider(window.ethereum);}await provider.send('eth_requestAccounts',[]);signer=await provider.getSigner();walletAddress=await signer.getAddress();registry=new ethers.Contract(CONTRACT_ADDRESS,CONTRACT_ABI,signer);ownerAddress=ownerAddress||await readRegistry.owner();const isOwner=walletAddress.toLowerCase()===ownerAddress.toLowerCase();$('#wallet-btn').innerHTML=`⌁ <span>${walletAddress.slice(0,6)}…${walletAddress.slice(-4)}</span>`;$('#account-role').textContent=isOwner?'Contract owner':'ผู้ตรวจสอบ (อ่านอย่างเดียว)';$('#chain-detail').textContent=isOwner?'เชื่อมต่อ · owner':'เชื่อมต่อ · read only';render();showToast(isOwner?'เชื่อมต่อ Sepolia ในสิทธิ์ owner แล้ว':'เชื่อมต่อ Sepolia แล้ว (อ่านอย่างเดียว)');}catch(error){showToast(error.shortMessage||error.message||'เชื่อมต่อ Wallet ไม่สำเร็จ');}};
if(location.hash.startsWith('#credential=')){const raw=decodeURIComponent(location.hash.slice(12));try{const data=JSON.parse(decodeURIComponent(escape(atob(raw))));$('#verify-input').value=JSON.stringify(data);setTimeout(()=>verify(JSON.stringify(data)),0);}catch{}}
render();
$('#today-label').textContent=new Intl.DateTimeFormat('th-TH',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date()).toUpperCase()+' · SKILLTRUST ACADEMY';
function syncNavigation(){const hash=location.hash.startsWith('#credential=')?'#verify':(location.hash||'#overview');document.querySelectorAll('.nav-item').forEach(link=>link.classList.toggle('active',link.getAttribute('href')===hash));}
window.addEventListener('hashchange',syncNavigation);
syncNavigation();
initializeChain();
