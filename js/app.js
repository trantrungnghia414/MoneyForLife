import {all,put,remove,replaceAll,clearAll} from './db.js';
import {watchAuth,logout,currentUser} from './auth.js';
const $=(s,r=document)=>r.querySelector(s);
const uid=()=>crypto.randomUUID();
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const today=()=>ymd(new Date());
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CUR={VND:'Việt Nam đồng',USD:'Đô la Mỹ',EUR:'Euro',JPY:'Yên Nhật',KRW:'Won Hàn Quốc',CNY:'Nhân dân tệ',THB:'Baht Thái',SGD:'Đô la Singapore',AUD:'Đô la Úc',CAD:'Đô la Canada',GBP:'Bảng Anh'};
const KEYS=['transactions','accounts','categories','budgets','debts','goals','assets','exchangeRates'];
const NAV=[['dashboard','🏠','Tổng quan'],['transactions','📒','Giao dịch'],['accounts','👛','Tài khoản'],['budgets','🎯','Ngân sách'],['categories','🏷️','Danh mục'],['debts','🤝','Công nợ'],['goals','🐷','Tiết kiệm'],['assets','💎','Tài sản'],['reports','📊','Báo cáo'],['settings','⚙️','Cài đặt']];
const MAIN=['dashboard','transactions','accounts'];
const TYPES={expense:'Chi tiền',income:'Thu tiền',transfer:'Chuyển khoản'};
const ACCT={cash:['💵','Tiền mặt'],bank:['🏦','Ngân hàng'],wallet:['👛','Ví điện tử'],credit:['💳','Thẻ tín dụng'],saving:['🐷','Tiết kiệm']};
const ICONS=['🍜','☕','🛵','🏠','🛍️','🧾','💊','🎮','📚','🎁','💵','✨','✈️','🐶','💄','📱','🏋️','🎬','🧩','📦'];
const METHODS=['Tiền mặt','Chuyển khoản','Thẻ','Ví điện tử'];
const ASSETS=['Bất động sản','Xe','Vàng','Chứng khoán','Crypto','Khác'];
const DEFCATS=[['Lương','income','💵'],['Thưởng','income','🎁'],['Thu nhập khác','income','✨'],['Ăn uống','expense','🍜'],['Di chuyển','expense','🛵'],['Nhà ở','expense','🏠'],['Mua sắm','expense','🛍️'],['Hóa đơn','expense','🧾'],['Sức khỏe','expense','💊'],['Giải trí','expense','🎮'],['Giáo dục','expense','📚'],['Khác','expense','📦']];
const S={page:'dashboard',period:today().slice(0,7),settings:{baseCurrency:'VND',theme:'auto'},f:{q:'',type:'all'},...Object.fromEntries(KEYS.map(k=>[k,[]]))};
const base=()=>S.settings.baseCurrency;
const money=(n,c=base())=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:c,maximumFractionDigits:['VND','JPY','KRW'].includes(c)?0:2}).format(Number(n)||0);
const fmtDate=s=>s?new Date(`${s}T00:00:00`).toLocaleDateString('vi-VN'):'—';
const dayLabel=s=>{const y=new Date();y.setDate(y.getDate()-1);return s===today()?'Hôm nay':s===ymd(y)?'Hôm qua':new Date(`${s}T00:00:00`).toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit'})};
const shift=(p,d)=>{const [y,m]=p.split('-').map(Number),x=new Date(y,m-1+d,1);return `${x.getFullYear()}-${pad(x.getMonth()+1)}`};
const monthLabel=p=>`Tháng ${+p.slice(5)}/${p.slice(0,4)}`;
const find=(k,id)=>S[k].find(x=>x.id===id);
const save=(name,text,type)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)};

/* ---------- Finance domain ---------- */
function rateFor(cur,date=today()){if(cur===base())return 1;const r=S.exchangeRates.filter(x=>x.from===cur&&x.to===base()&&x.date<=date).sort((a,b)=>b.date.localeCompare(a.date))[0];return Number(r?.rate)||null}
function toBase(amount,cur,date,rate,baseCur){const ok=!baseCur||baseCur===base();const r=cur===base()?1:(ok?Number(rate):0)||rateFor(cur,date);return r?Number(amount)*r:null}
const txCur=t=>t.currency||find('accounts',t.account)?.currency||'VND';
const txBase=t=>toBase(t.amount,txCur(t),t.date,t.fxRate,t.baseCurrency);
const inMonth=(p=S.period)=>S.transactions.filter(t=>t.date?.startsWith(p));
function balance(a){let v=Number(a.openingBalance??a.balance??0);for(const t of S.transactions){if(t.account===a.id){if(t.type==='income')v+=+t.amount;else v-=+t.amount}if(t.type==='transfer'&&t.toAccount===a.id)v+=+(t.toAmount??t.amount)}return v}
function total(type,p=S.period){let sum=0,miss=0;for(const t of inMonth(p))if(t.type===type){const b=txBase(t);b==null?miss++:sum+=b}return{sum,miss}}
function netWorth(){let sum=0,miss=0;for(const a of S.accounts){const b=toBase(balance(a),a.currency||'VND',today());b==null?miss++:sum+=b}return{sum,miss}}
function byCat(type,p=S.period){const m=new Map();for(const t of inMonth(p))if(t.type===type){const b=txBase(t);if(b!=null)m.set(t.category,(m.get(t.category)||0)+b)}return[...m].map(([id,v])=>({cat:find('categories',id),v})).sort((a,b)=>b.v-a.v)}
const used=b=>inMonth().filter(t=>t.type==='expense'&&t.category===b.category&&txCur(t)===(b.currency||'VND')).reduce((s,t)=>s+ +t.amount,0);
const paid=d=>(d.payments||[]).reduce((s,p)=>s+p.amount,0);
const missingTx=()=>inMonth().filter(t=>t.type!=='transfer'&&txBase(t)==null);

/* ---------- UI helpers ---------- */
const btn=(label,act,extra='')=>`<button class="btn primary sm" data-act="${act}" ${extra}>${label}</button>`;
const head=(sub,action='')=>`<div class="phead"><p>${sub}</p>${action}</div>`;
const empty=(i,t,p)=>`<div class="empty"><span>${i}</span><b>${t}</b>${p}</div>`;
const mon=()=>`<div class="mon"><button data-act="mon" data-d="-1" aria-label="Tháng trước">‹</button><b>${monthLabel(S.period)}</b><button data-act="mon" data-d="1" aria-label="Tháng sau">›</button></div>`;
const fxWarn=n=>n?`<div class="note warn">⚠️ ${n} khoản chưa có tỷ giá nên chưa được cộng vào tổng quy đổi. <button class="link" data-act="nav" data-p="settings">Thêm tỷ giá</button></div>`:'';
const bar=(p,cls='')=>`<div class="bar ${cls}"><i style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`;
const lab=(t,inner)=>`<label>${t}${inner}</label>`;
const inp=(name,val='',extra='')=>`<input name="${name}" value="${esc(val)}" ${extra}>`;
const sel=(name,items,cur,extra='')=>`<select name="${name}" ${extra}>${items.map(([v,l])=>`<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
const curSel=(name,cur=base(),extra='')=>sel(name,Object.keys(CUR).map(c=>[c,`${c} — ${CUR[c]}`]),cur,extra);
function toast(msg,action){const t=$('#toast');t.innerHTML=`<span>${esc(msg)}</span>${action?`<button data-act="undo">${action.label}</button>`:''}`;toast.fn=action?.fn;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),action?5000:2400)}
function sheet(html){$('#sheetBody').innerHTML=html;$('#sheet').classList.add('show');document.body.classList.add('lock');setTimeout(()=>{const a=$('#sheetBody [autofocus]');if(a&&!a.value)a.focus()},60)}
const closeSheet=()=>{$('#sheet').classList.remove('show');document.body.classList.remove('lock')};
const form=(name,title,d,body,del)=>sheet(`<form data-form="${name}"><h2>${title}</h2><input type="hidden" name="id" value="${d.id||''}">${body}<div class="actions">${d.id&&del?`<button type="button" class="btn danger" data-act="${del}" data-id="${d.id}">Xóa</button>`:''}<button class="btn primary">Lưu</button></div></form>`);

/* ---------- Pages ---------- */
const txRow=t=>{const c=find('categories',t.category),a=find('accounts',t.account),to=find('accounts',t.toAccount);const title=t.note||(t.type==='transfer'?`Chuyển tới ${to?.name||'—'}`:c?.name)||'Giao dịch';const sub=t.type==='transfer'?`${a?.name||'—'} → ${to?.name||'—'}`:`${c?.name||'Chưa phân loại'} · ${a?.name||'—'}`;return`<button class="row" data-act="editTx" data-id="${t.id}"><span class="ic ${t.type}">${t.type==='transfer'?'⇄':c?.icon||'•'}</span><span class="rt"><b>${esc(title)}</b><small>${esc(sub)}</small></span><strong class="${t.type}">${t.type==='income'?'+':t.type==='expense'?'−':''}${money(t.amount,txCur(t))}</strong></button>`};
const brk=type=>{const rows=byCat(type),tot=rows.reduce((s,r)=>s+r.v,0)||1;return rows.length?rows.map(r=>`<div class="brk"><span>${r.cat?.icon||'•'} ${esc(r.cat?.name||'Khác')}</span><b>${money(r.v)}</b>${bar(r.v/tot*100)}<small>${Math.round(r.v/tot*100)}%</small></div>`).join(''):'<p class="muted">Chưa có dữ liệu trong tháng này.</p>'};
const trend=()=>{const d=[...Array(6)].map((_,i)=>{const p=shift(S.period,i-5);return{p,i:total('income',p).sum,e:total('expense',p).sum}}),mx=Math.max(1,...d.flatMap(x=>[x.i,x.e]));return`<div class="trend">${d.map(x=>`<div class="tcol"><div class="tbars"><i class="ti" style="height:${x.i/mx*100}%" title="Thu ${money(x.i)}"></i><i class="te" style="height:${x.e/mx*100}%" title="Chi ${money(x.e)}"></i></div><small>T${+x.p.slice(5)}</small></div>`).join('')}</div><div class="legend"><span><i style="background:var(--inc)"></i>Thu</span><span><i style="background:var(--exp)"></i>Chi</span></div>`};
const V={};
V.dashboard=()=>{const inc=total('income'),exp=total('expense'),nw=netWorth();const alerts=S.budgets.filter(b=>(!b.period||b.period===S.period)&&b.limit&&used(b)/b.limit>=.8);const recent=inMonth().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
return`${mon()}<section class="hero"><small>Tổng số dư các tài khoản</small><strong>${money(nw.sum)}</strong><div class="hero-row"><div><small>Thu</small><b class="inc">${money(inc.sum)}</b></div><div><small>Chi</small><b>${money(exp.sum)}</b></div><div><small>Còn lại</small><b>${money(inc.sum-exp.sum)}</b></div></div></section>${fxWarn(nw.miss+inc.miss+exp.miss)}
<div class="quick"><button data-act="addTx" data-t="expense"><i>➖</i>Chi tiền</button><button data-act="addTx" data-t="income"><i>➕</i>Thu tiền</button><button data-act="addTx" data-t="transfer"><i>⇄</i>Chuyển</button></div>
${alerts.map(b=>{const u=used(b),c=find('categories',b.category);return`<div class="note ${u>b.limit?'bad':'warn'}">${c?.icon||''} <b>${esc(c?.name)}</b>: ${u>b.limit?'đã vượt':'sắp chạm'} ngân sách (${money(u,b.currency)} / ${money(b.limit,b.currency)})</div>`}).join('')}
<div class="grid2"><section class="card"><h3>Chi nhiều nhất</h3><br>${brk('expense').split('<div class="brk">').slice(0,6).join('<div class="brk">')}</section><section class="card"><h3>6 tháng gần đây</h3><br>${trend()}</section></div>
<section class="card"><div class="phead"><h3>Giao dịch gần đây</h3><button class="link" data-act="nav" data-p="transactions">Xem tất cả</button></div>${recent.length?`<div class="list">${recent.map(txRow).join('')}</div>`:empty('🧾','Chưa có giao dịch','<p>Bấm nút + để ghi khoản thu hoặc chi đầu tiên.</p>')}</section>`};
function txGroups(){const{q,type}=S.f,Q=q.toLowerCase();const list=inMonth().filter(t=>(type==='all'||t.type===type)&&(!Q||`${t.note||''} ${find('categories',t.category)?.name||''} ${find('accounts',t.account)?.name||''}`.toLowerCase().includes(Q))).sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||'').localeCompare(a.createdAt||''));if(!list.length)return`<section class="card">${empty('🔎','Không có giao dịch','<p>Thử đổi tháng hoặc bộ lọc.</p>')}</section>`;const g={};list.forEach(t=>(g[t.date]??=[]).push(t));return Object.entries(g).map(([d,items])=>{const n=items.reduce((s,t)=>s+(t.type==='income'?1:t.type==='expense'?-1:0)*(txBase(t)||0),0);return`<div class="day"><span>${dayLabel(d)}</span><span>${n?money(n):''}</span></div><section class="card list">${items.map(txRow).join('')}</section>`}).join('')}
V.transactions=()=>`${mon()}<div class="filters"><input id="q" type="search" placeholder="Tìm theo ghi chú, danh mục, tài khoản…" value="${esc(S.f.q)}" aria-label="Tìm giao dịch"><select id="ft" aria-label="Lọc loại">${[['all','Tất cả'],['income','Thu'],['expense','Chi'],['transfer','Chuyển']].map(([v,l])=>`<option value="${v}" ${S.f.type===v?'selected':''}>${l}</option>`).join('')}</select></div><div id="txList">${txGroups()}</div>`;
V.accounts=()=>{const nw=netWorth();return`${head(`Tổng quy đổi: <b>${money(nw.sum)}</b>`,btn('+ Thêm','editAcc'))}${fxWarn(nw.miss)}<div class="cards">${S.accounts.map(a=>`<button class="acc" data-act="editAcc" data-id="${a.id}"><span class="ai">${ACCT[a.type]?.[0]||'🏦'}</span><b>${esc(a.name)}</b><small>${ACCT[a.type]?.[1]||a.type} · ${a.currency}</small><strong>${money(balance(a),a.currency)}</strong></button>`).join('')}</div>${S.accounts.length?'':empty('👛','Chưa có tài khoản','<p>Tạo tài khoản để bắt đầu ghi giao dịch.</p>')}`};
V.budgets=()=>{const list=S.budgets.filter(b=>!b.period||b.period===S.period);return`${mon()}${head('Đặt hạn mức chi theo danh mục.',btn('+ Tạo','editBud'))}${list.map(b=>{const c=find('categories',b.category),u=used(b),p=b.limit?u/b.limit*100:0;return`<button class="card acc" style="width:100%" data-act="editBud" data-id="${b.id}"><div class="phead" style="margin:0"><b>${c?.icon||'•'} ${esc(c?.name||'Danh mục đã xóa')}</b><span class="badge">${b.period?'Tháng này':'Hằng tháng'}</span></div>${bar(p,p>100?'over':p>=80?'mid':'')}<div class="foot"><span>Đã chi ${money(u,b.currency)}</span><b>${p>100?`Vượt ${money(u-b.limit,b.currency)}`:`Còn ${money(b.limit-u,b.currency)}`}</b></div></button>`}).join('')||`<section class="card">${empty('🎯','Chưa có ngân sách','<p>Tạo hạn mức cho Ăn uống, Giải trí… để kiểm soát chi tiêu.</p>')}</section>`}`};
V.categories=()=>['expense','income'].map(t=>`<h3 style="margin:6px 4px 10px">${t==='expense'?'Chi tiêu':'Thu nhập'}</h3><div class="cards">${S.categories.filter(c=>c.type===t).map(c=>`<button class="acc" data-act="editCat" data-id="${c.id}"><span class="ai">${c.icon||'•'}</span><b>${esc(c.name)}</b></button>`).join('')}</div>`).join('')+head('',btn('+ Thêm danh mục','editCat'));
V.debts=()=>{const sum=k=>S.debts.filter(d=>d.kind===k).reduce((s,d)=>s+(toBase(d.amount-paid(d),d.currency,today())||0),0);return`${head(`Phải thu <b class="inc">${money(sum('lend'))}</b> · Phải trả <b style="color:var(--exp)">${money(sum('borrow'))}</b>`,btn('+ Thêm','editDebt'))}<div class="cards">${S.debts.map(d=>{const p=paid(d),left=d.amount-p,done=left<=0;return`<div class="acc"><div class="phead" style="margin:0"><small>${d.kind==='lend'?'Phải thu':'Phải trả'}${d.due?` · hạn ${fmtDate(d.due)}`:''}</small>${done?'<span class="badge ok">Đã tất toán</span>':''}</div><b>${esc(d.person)}</b><strong>${money(Math.max(left,0),d.currency)}</strong>${bar(p/d.amount*100)}<small>Đã ${d.kind==='lend'?'thu':'trả'} ${money(p,d.currency)} / ${money(d.amount,d.currency)}${d.note?` · ${esc(d.note)}`:''}</small><div class="btns" style="margin-top:10px">${done?'':`<button class="btn sm primary" data-act="payDebt" data-id="${d.id}">Ghi ${d.kind==='lend'?'thu':'trả'}</button>`}<button class="btn sm" data-act="editDebt" data-id="${d.id}">Sửa</button></div></div>`}).join('')}</div>${S.debts.length?'':`<section class="card">${empty('🤝','Chưa có khoản công nợ','<p>Ghi lại tiền cho vay hoặc đi vay để không quên.</p>')}</section>`}`};
V.goals=()=>`${head('Theo dõi tiến độ các mục tiêu.',btn('+ Tạo mục tiêu','editGoal'))}<div class="cards">${S.goals.map(g=>{const p=g.target?g.saved/g.target*100:0;return`<div class="acc"><b>🎯 ${esc(g.name)}</b><small>${g.deadline?`Hạn ${fmtDate(g.deadline)}`:'Không đặt hạn'}</small><strong>${money(g.saved,g.currency)}</strong>${bar(p)}<small>${Math.round(p)}% của ${money(g.target,g.currency)}</small><div class="btns" style="margin-top:10px"><button class="btn sm primary" data-act="depGoal" data-id="${g.id}">Nạp / rút</button><button class="btn sm" data-act="editGoal" data-id="${g.id}">Sửa</button></div></div>`}).join('')}</div>${S.goals.length?'':`<section class="card">${empty('🐷','Chưa có mục tiêu','<p>Đặt mục tiêu như “Mua laptop” hay “Quỹ khẩn cấp”.</p>')}</section>`}`;
V.assets=()=>{const sum=S.assets.reduce((s,a)=>s+(toBase(a.value,a.currency,today())||0),0);return`${head(`Tổng giá trị ước tính: <b>${money(sum)}</b>`,btn('+ Thêm','editAsset'))}<div class="cards">${S.assets.map(a=>`<button class="acc" data-act="editAsset" data-id="${a.id}"><small>${esc(a.type)}</small><b>${esc(a.name)}</b><strong>${money(a.value,a.currency)}</strong></button>`).join('')}</div>${S.assets.length?'':`<section class="card">${empty('💎','Chưa có tài sản','<p>Ghi nhận xe, vàng, chứng khoán… ngoài tài khoản tiền.</p>')}</section>`}<div class="note">Giá trị tài sản là ước tính, không tính vào số dư tài khoản.</div>`};
V.reports=()=>{const i=total('income'),e=total('expense'),miss=missingTx(),rate=i.sum?Math.round((i.sum-e.sum)/i.sum*100):0;return`${mon()}<div class="grid2"><section class="card"><small>Tổng thu</small><h2 class="inc" style="margin:0">${money(i.sum)}</h2></section><section class="card"><small>Tổng chi</small><h2 style="margin:0;color:var(--exp)">${money(e.sum)}</h2></section></div><div class="note">Tỷ lệ tiết kiệm tháng này: <b>${rate}%</b> (thu − chi) / thu. Quy đổi sang ${base()}.</div>${fxWarn(miss.length)}<div class="grid2"><section class="card"><h3>Chi theo danh mục</h3><br>${brk('expense')}</section><section class="card"><h3>Thu theo danh mục</h3><br>${brk('income')}</section></div><section class="card"><h3>Xu hướng 6 tháng</h3><br>${trend()}</section>${miss.length?`<section class="card"><h3>Giao dịch chưa có tỷ giá</h3><div class="list">${miss.map(txRow).join('')}</div></section>`:''}<div class="btns"><button class="btn" data-act="csv">↓ Xuất CSV tháng này</button></div>`};
V.settings=()=>{const rates=S.exchangeRates.filter(r=>r.to===base()).sort((a,b)=>b.date.localeCompare(a.date));return`<section class="card settings"><h3>Tài khoản</h3><div class="acct-line"><b>${esc(currentUser()?.email||'')}</b><button class="btn danger sm" data-act="logout">Đăng xuất</button></div></section>
<section class="card settings"><h3>Giao diện</h3><p>Chọn sáng, tối hoặc theo thiết bị.</p><div class="btns">${[['auto','Tự động'],['light','Sáng'],['dark','Tối']].map(([v,l])=>`<button class="btn ${S.settings.theme===v?'primary':''}" data-act="theme" data-v="${v}">${l}</button>`).join('')}</div></section>
<section class="card settings"><h3>Đồng tiền cơ sở</h3><p>Dùng để tổng hợp báo cáo. Số dư từng tài khoản vẫn hiện theo đồng tiền riêng.</p>${curSel('base',base(),'id="base"')}</section>
<section class="card settings"><h3>Tỷ giá thủ công</h3><p>1 đơn vị ngoại tệ = bao nhiêu ${base()}. Lưu theo ngày áp dụng.</p><form data-form="rate"><div class="row2">${lab('Ngoại tệ',sel('from',Object.keys(CUR).filter(c=>c!==base()).map(c=>[c,c]),''))}${lab('Tỷ giá',inp('rate','','type="number" step="any" min="0" required placeholder="VD: 25400"'))}</div>${lab('Ngày áp dụng',inp('date',today(),'type="date" required'))}<button class="btn primary">Lưu tỷ giá</button></form><div class="rates" style="margin-top:12px">${rates.slice(0,10).map(r=>`<div class="row"><span class="rt"><b>1 ${r.from} = ${r.rate} ${r.to}</b><small>${fmtDate(r.date)}</small></span><button class="btn sm danger" data-act="delRate" data-id="${r.id}">Xóa</button></div>`).join('')||'<small>Chưa có tỷ giá.</small>'}</div></section>
<section class="card settings"><h3>Sao lưu & phục hồi</h3><p>Dữ liệu được lưu trên Firebase theo tài khoản của bạn. Vẫn nên xuất file sao lưu định kỳ.</p><div class="btns"><button class="btn primary" data-act="export">↓ Xuất JSON</button><label class="btn" for="importFile" style="margin:0">↑ Nhập sao lưu</label><input hidden type="file" id="importFile" accept="application/json"></div></section>
<section class="card settings"><h3>Xóa dữ liệu</h3><p>Không thể hoàn tác nếu chưa có bản sao lưu.</p><button class="btn danger" data-act="clear">Xóa toàn bộ dữ liệu</button></section><p class="muted" style="text-align:center">MoneyForLife V3 · Đồng bộ Firebase</p>`};

/* ---------- Sheets ---------- */
function openTx(d={}){
 if(!S.accounts.length){toast('Hãy tạo tài khoản trước');return nav('accounts')}
 const type=d.type||'expense',acc=find('accounts',d.account)||find('accounts',localStorage.getItem('mfl-acc'))||S.accounts[0];
 const to=type==='transfer'?(find('accounts',d.toAccount)&&d.toAccount!==acc.id?find('accounts',d.toAccount):S.accounts.find(a=>a.id!==acc.id)):null;
 const cats=S.categories.filter(c=>c.type===type),cat=cats.some(c=>c.id===d.category)?d.category:cats[0]?.id,cross=to&&to.currency!==acc.currency,date=d.date||today();
 const ra=rateFor(acc.currency,date),rb=to&&rateFor(to.currency,date),ratio=cross&&ra&&rb?ra/rb:0;let ta=d.toAmount;if(cross&&!ta&&d.amount&&ratio)ta=Math.round(d.amount*ratio*100)/100;
 const accs=S.accounts.map(a=>[a.id,`${a.name} · ${a.currency}`]);
 sheet(`<form data-form="tx"><h2>${d.id?'Sửa giao dịch':'Thêm giao dịch'}</h2><input type="hidden" name="id" value="${d.id||''}"><div class="seg" role="radiogroup">${Object.entries(TYPES).map(([k,l])=>`<label><input type="radio" name="type" value="${k}" ${k===type?'checked':''}><span>${l}</span></label>`).join('')}</div>
 <div class="amt"><input name="amount" type="number" step="any" min="0" inputmode="decimal" placeholder="0" value="${d.amount||''}" data-cur="${acc.currency}" data-ratio="${ratio}" required autofocus aria-label="Số tiền"><em>${acc.currency}</em></div><small id="amtPrev"></small>
 ${type!=='transfer'?`<div class="chips">${cats.map(c=>`<label><input type="radio" name="category" value="${c.id}" ${c.id===cat?'checked':''}><span>${c.icon||''} ${esc(c.name)}</span></label>`).join('')||'<small>Chưa có danh mục loại này. Hãy tạo trong mục Danh mục.</small>'}</div>`:''}
 ${lab(type==='transfer'?'Từ tài khoản':'Tài khoản',sel('account',accs,acc.id))}
 ${type==='transfer'?lab('Đến tài khoản',sel('toAccount',accs,to?.id))+(cross?lab(`Số tiền nhận (${to.currency})${ratio?' — gợi ý theo tỷ giá đã lưu':''}`,`<input name="toAmount" type="number" step="any" min="0" value="${ta||''}" data-auto="${ratio&&!d.toAmount?1:0}" placeholder="Nhập số tiền nhận">`):''):''}
 <div class="row2">${lab('Ngày',inp('date',date,'type="date" required'))}${lab('Phương thức',sel('method',METHODS.map(m=>[m,m]),d.method||'Tiền mặt'))}</div>
 ${lab('Ghi chú',inp('note',d.note||'','maxlength="180" placeholder="VD: Ăn trưa, nhận lương…"'))}
 <div class="actions">${d.id?`<button type="button" class="btn danger" data-act="delTx" data-id="${d.id}">Xóa</button>`:''}<button class="btn primary">Lưu giao dịch</button></div></form>`);
 prevAmt();
}
function prevAmt(){const i=$('#sheetBody [name=amount]'),p=$('#amtPrev');if(i&&p)p.textContent=+i.value>0?`= ${money(i.value,i.dataset.cur)}`:''}
const openAcc=(a={})=>{const lock=a.id&&S.transactions.some(t=>t.account===a.id||t.toAccount===a.id);form('acc',a.id?'Sửa tài khoản':'Thêm tài khoản',a,`${lab('Tên tài khoản',inp('name',a.name,'required maxlength="40" placeholder="VD: Vietcombank, Tiền mặt…" autofocus'))}<div class="row2">${lab('Loại',sel('type',Object.entries(ACCT).map(([k,[i,l]])=>[k,`${i} ${l}`]),a.type||'bank'))}${lab('Đồng tiền',curSel('currency',a.currency||base(),lock?'disabled':''))}</div>${lock?'<small>Tài khoản đã có giao dịch nên không đổi được đồng tiền.</small>':''}${lab('Số dư đầu kỳ',inp('openingBalance',a.openingBalance??0,'type="number" step="any"'))}`,'delAcc')};
const openBud=(b={})=>{const cats=S.categories.filter(c=>c.type==='expense');form('bud',b.id?'Sửa ngân sách':'Tạo ngân sách',b,`${lab('Danh mục',sel('category',cats.map(c=>[c.id,`${c.icon||''} ${c.name}`]),b.category))}${lab('Hạn mức',inp('limit',b.limit||'','type="number" step="any" min="0" required autofocus'))}${lab('Đồng tiền',curSel('currency',b.currency||base()))}<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="once" ${b.period?'checked':''}> Chỉ áp dụng cho ${monthLabel(b.period||S.period).toLowerCase()}</label><small>Không tick: ngân sách lặp lại mỗi tháng. Chỉ tính các khoản chi cùng đồng tiền.</small><br><br>`,'delBud')};
const openCat=(c={})=>{const lock=c.id&&S.transactions.some(t=>t.category===c.id);form('cat',c.id?'Sửa danh mục':'Thêm danh mục',c,`${lab('Tên',inp('name',c.name,'required maxlength="30" autofocus'))}${lab('Loại',sel('type',[['expense','Chi tiêu'],['income','Thu nhập']],c.type||'expense',lock?'disabled':''))}<div class="chips">${ICONS.map(i=>`<label><input type="radio" name="icon" value="${i}" ${i===(c.icon||ICONS[0])?'checked':''}><span>${i}</span></label>`).join('')}</div>`,'delCat')};
const openDebt=(d={})=>form('debt',d.id?'Sửa khoản nợ':'Thêm công nợ',d,`${lab('Loại',sel('kind',[['lend','Cho vay (phải thu)'],['borrow','Đi vay (phải trả)']],d.kind||'lend'))}${lab('Người / đơn vị',inp('person',d.person,'required maxlength="60" autofocus'))}<div class="row2">${lab('Số tiền',inp('amount',d.amount||'','type="number" step="any" min="0" required'))}${lab('Đồng tiền',curSel('currency',d.currency||base()))}</div><div class="row2">${lab('Ngày',inp('date',d.date||today(),'type="date"'))}${lab('Hạn (tùy chọn)',inp('due',d.due,'type="date"'))}</div>${lab('Ghi chú',inp('note',d.note,'maxlength="120"'))}`,'delDebt');
const openGoal=(g={})=>form('goal',g.id?'Sửa mục tiêu':'Tạo mục tiêu',g,`${lab('Tên mục tiêu',inp('name',g.name,'required maxlength="50" autofocus'))}<div class="row2">${lab('Số tiền cần',inp('target',g.target||'','type="number" step="any" min="0" required'))}${lab('Đồng tiền',curSel('currency',g.currency||base()))}</div><div class="row2">${lab('Đã có',inp('saved',g.saved||0,'type="number" step="any" min="0"'))}${lab('Hạn (tùy chọn)',inp('deadline',g.deadline,'type="date"'))}</div>`,'delGoal');
const openAsset=(a={})=>form('asset',a.id?'Sửa tài sản':'Thêm tài sản',a,`${lab('Tên tài sản',inp('name',a.name,'required maxlength="50" autofocus'))}${lab('Loại',sel('type',ASSETS.map(x=>[x,x]),a.type||'Khác'))}<div class="row2">${lab('Giá trị ước tính',inp('value',a.value||'','type="number" step="any" min="0" required'))}${lab('Đồng tiền',curSel('currency',a.currency||base()))}</div>`,'delAsset');

/* ---------- Form handlers ---------- */
const FORMS={
 async tx(f){const amount=+f.amount,a=find('accounts',f.account),type=f.type;if(!(amount>0)||!a)return{err:'Nhập số tiền lớn hơn 0'};const old=find('transactions',f.id),cur=a.currency;
  const t={id:f.id||uid(),type,amount,currency:cur,category:type==='transfer'?null:f.category||null,account:a.id,toAccount:null,toAmount:null,transferRate:null,date:f.date||today(),method:f.method,note:(f.note||'').trim(),createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
  if(type!=='transfer'&&!t.category)return{err:'Hãy chọn danh mục'};
  if(type==='transfer'){const to=find('accounts',f.toAccount);if(!to||to.id===a.id)return{err:'Chọn tài khoản nhận khác tài khoản nguồn'};t.toAccount=to.id;if(to.currency===cur)t.toAmount=amount;else{const x=+f.toAmount;if(!(x>0))return{err:`Nhập số tiền nhận (${to.currency})`};t.toAmount=x;t.transferRate=x/amount}}
  const fx=rateFor(cur,t.date);if(fx){t.fxRate=fx;t.baseAmount=amount*fx;t.baseCurrency=base()}
  localStorage.setItem('mfl-acc',a.id);await put('transactions',t);return'Đã lưu giao dịch'},
 async acc(f){const old=find('accounts',f.id),name=f.name.trim();if(!name)return{err:'Nhập tên tài khoản'};await put('accounts',{id:f.id||uid(),name,type:f.type,currency:f.currency||old?.currency||'VND',openingBalance:+f.openingBalance||0,createdAt:old?.createdAt||new Date().toISOString()})},
 async bud(f){if(!f.category||!(+f.limit>0))return{err:'Chọn danh mục và nhập hạn mức'};const old=find('budgets',f.id);await put('budgets',{id:f.id||uid(),category:f.category,limit:+f.limit,currency:f.currency,period:f.once?(old?.period||S.period):''})},
 async cat(f){const old=find('categories',f.id),name=f.name.trim();if(!name)return{err:'Nhập tên danh mục'};await put('categories',{id:f.id||uid(),name,type:f.type||old?.type||'expense',icon:f.icon})},
 async debt(f){if(!(+f.amount>0))return{err:'Nhập số tiền hợp lệ'};const old=find('debts',f.id);await put('debts',{id:f.id||uid(),person:f.person.trim(),kind:f.kind,amount:+f.amount,currency:f.currency,date:f.date||today(),due:f.due||'',note:f.note||'',payments:old?.payments||[]})},
 async pay(f){const d=find('debts',f.id),a=+f.amount;if(!(a>0))return{err:'Nhập số tiền hợp lệ'};if(a>d.amount-paid(d)+1e-9)return{err:'Số tiền vượt quá số còn lại'};d.payments=[...(d.payments||[]),{date:f.date||today(),amount:a}];await put('debts',d);return'Đã ghi nhận'},
 async goal(f){if(!(+f.target>0))return{err:'Nhập số tiền mục tiêu'};await put('goals',{id:f.id||uid(),name:f.name.trim(),target:+f.target,saved:+f.saved||0,currency:f.currency,deadline:f.deadline||''})},
 async dep(f){const g=find('goals',f.id),a=+f.amount;if(!a)return{err:'Nhập số tiền khác 0'};g.saved=Math.max(0,g.saved+a);await put('goals',g);return a>0?'Đã nạp tiền':'Đã rút tiền'},
 async asset(f){if(!(+f.value>0))return{err:'Nhập giá trị hợp lệ'};await put('assets',{id:f.id||uid(),name:f.name.trim(),type:f.type,value:+f.value,currency:f.currency})},
 async rate(f){const r=+f.rate;if(!(r>0)||!f.date)return{err:'Nhập tỷ giá hợp lệ'};await put('exchangeRates',{id:`${f.from}-${base()}-${f.date}`,from:f.from,to:base(),rate:r,date:f.date,source:'manual'});return'Đã lưu tỷ giá'}
};

/* ---------- Actions ---------- */
const nav=p=>{closeSheet();location.hash=`#/${p}`};
const confirmDel=async(store,id,msg)=>{if(!confirm(msg))return;await remove(store,id);closeSheet();await load();toast('Đã xóa')};
const ACT={
 nav:({p})=>nav(p),
 more:()=>sheet(`<h2>Menu</h2><div class="menu">${NAV.filter(n=>!MAIN.includes(n[0])).map(([p,i,l])=>`<button data-act="nav" data-p="${p}"><span>${i}</span>${l}</button>`).join('')}</div>`),
 mon:({d})=>{S.period=shift(S.period,+d);render()},
 toggleTheme:async()=>{S.settings.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';await put('settings',{id:'preferences',...S.settings});applyTheme();render()},
 theme:async({v})=>{S.settings.theme=v;await put('settings',{id:'preferences',...S.settings});applyTheme();render()},
 addTx:({t})=>openTx({type:t||'expense'}),
 editTx:({id})=>openTx({...find('transactions',id)}),
 delTx:async({id})=>{const old=find('transactions',id);await remove('transactions',id);closeSheet();await load();toast('Đã xóa giao dịch',{label:'Hoàn tác',fn:async()=>{await put('transactions',old);await load()}})},
 undo:async()=>{$('#toast').classList.remove('show');await toast.fn?.()},
 editAcc:({id})=>openAcc(find('accounts',id)),
 delAcc:({id})=>S.transactions.some(t=>t.account===id||t.toAccount===id)?toast('Tài khoản đã có giao dịch nên chưa thể xóa. Hãy xóa các giao dịch đó trước.'):confirmDel('accounts',id,'Xóa tài khoản này?'),
 editBud:({id})=>openBud(find('budgets',id)),delBud:({id})=>confirmDel('budgets',id,'Xóa ngân sách này?'),
 editCat:({id})=>openCat(find('categories',id)),
 delCat:({id})=>S.transactions.some(t=>t.category===id)||S.budgets.some(b=>b.category===id)?toast('Danh mục đang được dùng trong giao dịch hoặc ngân sách.'):confirmDel('categories',id,'Xóa danh mục này?'),
 editDebt:({id})=>openDebt(find('debts',id)),delDebt:({id})=>confirmDel('debts',id,'Xóa khoản công nợ này?'),
 payDebt:({id})=>{const d=find('debts',id);form('pay',`Ghi ${d.kind==='lend'?'khoản thu':'khoản trả'} · ${esc(d.person)}`,{id:d.id},`${lab(`Số tiền (còn ${money(d.amount-paid(d),d.currency)})`,inp('amount',d.amount-paid(d),'type="number" step="any" min="0" required autofocus'))}${lab('Ngày',inp('date',today(),'type="date"'))}`)},
 editGoal:({id})=>openGoal(find('goals',id)),delGoal:({id})=>confirmDel('goals',id,'Xóa mục tiêu này?'),
 depGoal:({id})=>form('dep',`Nạp / rút · ${esc(find('goals',id).name)}`,{id},lab('Số tiền (nhập số âm để rút)',inp('amount','','type="number" step="any" required autofocus'))),
 editAsset:({id})=>openAsset(find('assets',id)),delAsset:({id})=>confirmDel('assets',id,'Xóa tài sản này?'),
 delRate:({id})=>confirmDel('exchangeRates',id,'Xóa tỷ giá này?'),
 csv:()=>{const rows=[['Ngày','Loại','Danh mục','Tài khoản','Số tiền','Tiền tệ','Ghi chú'],...inMonth().sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[t.date,TYPES[t.type],find('categories',t.category)?.name||'',find('accounts',t.account)?.name||'',t.amount,txCur(t),t.note||''])];save(`giao-dich-${S.period}.csv`,'\ufeff'+rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n'),'text/csv');toast('Đã xuất CSV')},
 export:async()=>{const data={app:'MoneyForLife',version:3,exportedAt:new Date().toISOString()};for(const k of[...KEYS,'settings'])data[k]=await all(k);save(`moneyforlife-${today()}.json`,JSON.stringify(data,null,2),'application/json');toast('Đã xuất bản sao lưu')},
 logout:async()=>{await logout();location.reload()},
 clear:async()=>{if(confirm('Xóa toàn bộ dữ liệu MoneyForLife của tài khoản này trên Firebase? Không thể hoàn tác.')){await clearAll();await load();toast('Đã xóa dữ liệu')}}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(el)return void ACT[el.dataset.act]?.(el.dataset,el);if(e.target.id==='sheet')closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
document.addEventListener('submit',async e=>{const f=e.target.closest('form[data-form]');if(!f)return;e.preventDefault();try{const r=await FORMS[f.dataset.form](Object.fromEntries(new FormData(f)));if(r?.err)return toast(r.err);closeSheet();await load();toast(r||'Đã lưu')}catch(err){console.error(err);toast('Có lỗi khi lưu, vui lòng thử lại')}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='q'){S.f.q=t.value;$('#txList').innerHTML=txGroups()}if(t.name==='amount'&&t.closest('[data-form=tx]')){prevAmt();const x=$('#sheetBody [name=toAmount]');if(x?.dataset.auto==='1'&&+t.dataset.ratio)x.value=Math.round(t.value*t.dataset.ratio*100)/100}if(t.name==='toAmount')t.dataset.auto='0'});
document.addEventListener('change',async e=>{const t=e.target,f=t.form;if(t.id==='ft'){S.f.type=t.value;$('#txList').innerHTML=txGroups()}if(t.id==='base'){S.settings.baseCurrency=t.value;await put('settings',{id:'preferences',...S.settings});await load();toast('Đã đổi đồng tiền cơ sở')}if(f?.dataset.form==='tx'&&['type','account','toAccount'].includes(t.name))openTx(Object.fromEntries(new FormData(f)));if(t.id==='importFile')importBackup(t)});
async function importBackup(t){const file=t.files?.[0];if(!file)return;try{const d=JSON.parse(await file.text());if(d.app!=='MoneyForLife'||!Array.isArray(d.transactions)||!Array.isArray(d.accounts))throw Error('File không đúng định dạng MoneyForLife');if(!confirm('Nhập bản sao lưu sẽ thay thế toàn bộ dữ liệu hiện tại. Tiếp tục?'))return;await replaceAll(d);await load();toast('Đã phục hồi dữ liệu')}catch(err){alert(`Không thể nhập dữ liệu: ${err.message}`)}t.value=''}

/* ---------- Shell ---------- */
const applyTheme=()=>{const t=S.settings.theme||'auto',dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.theme=dark?'dark':'light';$('meta[name=theme-color]').content=dark?'#0a101b':'#eef1f6'};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',applyTheme);
let last;
function render(){const p=S.page;$('#title').textContent=NAV.find(n=>n[0]===p)[2];$('#today').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'});$('#view').innerHTML=V[p]();document.querySelectorAll('.side [data-p],.tabs [data-p]').forEach(b=>b.classList.toggle('on',b.dataset.p===p||(b.dataset.p==='more'&&!MAIN.includes(p))));if(last!==p)scrollTo(0,0);last=p}
function route(){const p=(location.hash.match(/^#\/(\w+)/)||[])[1];S.page=V[p]?p:'dashboard';render()}
async function load(){
 for(const k of KEYS)S[k]=await all(k);
 const saved=(await all('settings')).find(x=>x.id==='preferences');S.settings={baseCurrency:'VND',theme:'auto',...saved};
 for(const a of S.accounts)if(a.openingBalance===undefined){let l=0;for(const t of S.transactions){if(t.account===a.id){if(t.type==='income')l+=+t.amount;else l-=+t.amount}if(t.type==='transfer'&&t.toAccount===a.id)l+=+t.amount}a.openingBalance=Number(a.balance||0)-l;a.currency=a.currency||'VND';await put('accounts',a)}
 if(!S.accounts.length){for(const [name,type] of[['Tiền mặt','cash'],['Ngân hàng','bank']])await put('accounts',{id:uid(),name,type,currency:'VND',openingBalance:0});S.accounts=await all('accounts')}
 if(!S.categories.length){for(const [name,type,icon] of DEFCATS)await put('categories',{id:uid(),name,type,icon});S.categories=await all('categories')}
 applyTheme();render();
}
$('#side').innerHTML=`<div class="brand"><i>M</i>MoneyForLife</div><nav>${NAV.map(([p,i,l])=>`<button data-act="nav" data-p="${p}"><span>${i}</span>${l}</button>`).join('')}</nav><div class="foot2">☁️ Đồng bộ Firebase<br><span id="who"></span></div>`;
const tab=([p,i,l])=>`<button data-act="nav" data-p="${p}"><span>${i}</span><small>${l}</small></button>`;
$('#tabs').innerHTML=NAV.slice(0,2).map(tab).join('')+'<button class="fab" data-act="addTx" aria-label="Thêm giao dịch">+</button>'+tab(NAV[2])+'<button data-act="more" data-p="more"><span>☰</span><small>Thêm</small></button>';
addEventListener('hashchange',()=>{if(S.accounts.length)route()});
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
watchAuth(async user=>{$('#who').textContent=user.email||'';try{await load();route()}catch(err){console.error(err);toast('Không thể tải dữ liệu từ Firebase')}});
