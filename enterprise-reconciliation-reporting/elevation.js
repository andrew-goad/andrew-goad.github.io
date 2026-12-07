/* Navigation and a view of recorded sample results; no native model execution. */
(() => {
  "use strict";
  const source = typeof document !== "undefined" ? document.getElementById("sample-records") : null;
  function view(records, mode) {
    const field = mode === "decision" ? "decision_changed" : "any_field_changed";
    return records.map(row => ({...row, compared: field, status: row.presence === "matched" ? (row[field] === "1" ? "Changed" : "Unchanged") : (row.presence === "baseline_only" ? "Baseline only" : "Challenger only")}));
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {view};
  if (typeof document === "undefined") return;
  const $ = id => document.getElementById(id);
  const money = value => value === "" ? "Not recorded" : Number(value).toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
  function revealTarget(focus = false) {
    if (!location.hash || location.hash.includes("=")) return;
    let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = $(id); if (!target) return;
    let parent = target.parentElement;
    while (parent) { if (parent.tagName === "DETAILS") parent.open = true; parent = parent.parentElement; }
    if (target.tagName === "DETAILS") target.open = true;
    if (focus) { target.setAttribute("tabindex","-1"); target.focus({preventScroll:true}); }
    requestAnimationFrame(()=>target.scrollIntoView({block:"start"}));
  }
  // Only public display state is retained; no visitor files or credentials are stored.
  const disclosureKey = "enterprise-elevation-disclosures:" + location.pathname;
  let opened = []; try { opened = JSON.parse(sessionStorage.getItem(disclosureKey)||"[]"); } catch {}
  for (const id of Array.isArray(opened) ? opened : []) { const d=$(id); if(d?.tagName==="DETAILS" && !d.closest("header")) d.open=true; }
  document.querySelectorAll("details[id]").forEach(d => d.addEventListener("toggle", () => {
    if(d.closest("header")) return;
    try { sessionStorage.setItem(disclosureKey,JSON.stringify(Array.from(document.querySelectorAll("details[id][open]")).filter(x=>!x.closest("header")).map(x=>x.id))); } catch {}
  }));
  document.querySelectorAll("header details").forEach(menu => {
    menu.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{menu.open=false;}));
    menu.addEventListener("keydown",event=>{if(event.key==="Escape"&&menu.open){menu.open=false;menu.querySelector("summary").focus();}});
  });
  window.addEventListener("hashchange",()=>revealTarget(true));
  revealTarget(false);

  if (!source) return;
  const records=JSON.parse(source.textContent), recordIds=new Set(records.map(r=>r["key.application_id"]));
  const legacy=JSON.parse($("legacy-anchors")?.textContent||"{}"), oldTarget=legacy[location.hash.slice(1)];
  if (oldTarget?.startsWith("#")) {
    history.replaceState(null,"",location.pathname+location.search+oldTarget);revealTarget(false);
  } else if (location.hash.includes("group=") || oldTarget) {
    const dest = new URL(oldTarget||("campaign.html"+location.hash),location.href); dest.search=location.search;
    location.replace(dest.href); return;
  }
  let mode="fields", selected="A-003";
  function readState() {
    const q=new URLSearchParams(location.search);
    mode=q.get("comparison")==="decision" ? "decision" : "fields";
    selected=recordIds.has(q.get("sample")) ? q.get("sample") : "A-003";
    const invalid=(q.has("comparison")&&!['fields','decision'].includes(q.get('comparison')))||(q.has('sample')&&!recordIds.has(q.get('sample')));
    $("sample-url-note").hidden=!invalid;
    return q;
  }
  function writeState() {
    const u=new URL(location.href);u.searchParams.set("comparison",mode);u.searchParams.set("sample",selected);
    if(u.href!==location.href)history.pushState({enterpriseSample:true},"",u.href);
  }
  function cell(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
  function render(focus=false) {
    const rows=view(records,mode), matched=rows.filter(r=>r.presence==="matched"), changed=matched.filter(r=>r.status==="Changed").length;
    document.querySelectorAll('input[name="comparison"]').forEach(r=>{r.checked=r.value===mode;});
    $("sample-changed").textContent=changed;
    $("sample-stable").textContent=matched.length-changed;
    $("sample-definition").textContent=mode==="decision" ? "Decision label only" : "Decision, amount and reason";
    $("sample-conclusion").textContent=mode==="decision" ? "A-003 is unchanged under this question: its decision label is still Counteroffer. The $4,000 amount reduction is visible in the source but excluded from this comparison." : "A-003 is the additional changed record: its decision and reason agree, but its amount falls by $4,000. Two matched records keep every configured business value.";
    $("sample-print-context").textContent="Selected comparison: "+$("sample-definition").textContent+". Five matched keys; one baseline-only and one challenger-only key remain separate.";
    const tbody=$("sample-table-body");tbody.replaceChildren(...rows.map(row=>{
      const id=row["key.application_id"], tr=document.createElement("tr"),th=cell("th","");th.scope="row";
      const button=cell("button",id);button.type="button";button.setAttribute("aria-label","Inspect recorded sample "+id);button.setAttribute("aria-pressed",String(selected===id));
      button.addEventListener("click",()=>{selected=id;writeState();render(true);});th.append(button);
      tr.setAttribute("aria-selected",String(selected===id));tr.append(th,cell("td",row.presence==="matched"?"Matched":row.status),cell("td",row["baseline.decision"]||"No record"),cell("td",row["challenger.decision"]||"No record"),cell("td",row.presence==="matched"?row.status:"Outside matched count"));return tr;
    }));
    const row=rows.find(r=>r["key.application_id"]===selected), missing=row.presence!=="matched";
    $("sample-record-heading").textContent=selected+" · "+row.status;
    $("sample-record-scope").textContent=missing?"This key has no partner on the other side. It is excluded from the five matched comparisons.":"Recorded sample · paired by application_id · "+$("sample-definition").textContent.toLowerCase();
    $("sample-record-fields").replaceChildren(...["decision","amount","reason"].map(field=>{
      const a=row["baseline."+field],b=row["challenger."+field],ignored=field!=="decision"&&mode==="decision",equal=field==="amount"?((a===""&&b==="")||(a!==""&&b!==""&&Number(a)===Number(b))):a===b;
      const tr=document.createElement("tr"), th=cell("th",field.charAt(0).toUpperCase()+field.slice(1));th.scope="row";
      tr.append(th,cell("td",row.presence==="challenger_only"?"No record":field==="amount"?money(a):a||"Not recorded"),cell("td",row.presence==="baseline_only"?"No record":field==="amount"?money(b):b||"Not recorded"),cell("td",missing?"Unmatched key":ignored?"Not compared":equal?"Same":"Changed"));
      if(ignored)tr.className="e-ignored";return tr;
    }));
    $("sample-record-judgment").textContent=selected==="A-003" ? "Both versions say Counteroffer and Product cap. The recorded amount falls from $20,000 to $16,000. The comparison definition determines whether that difference enters the changed-record count." : selected==="A-004" ? "15,000.0 and 15,000.00 are equal under the decimal field rule. Formatting alone is not a changed offer." : selected==="A-002" ? "The baseline amount is missing and the challenger amount is zero. The contract preserves that distinction." : missing ? "Six rows on each side do not establish equal populations: A-006 appears only in the baseline, while A-007 appears only in the challenger." : selected==="A-001" ? "The decision moves from Counteroffer to Review; amount and reason also differ. This is one changed matched record, even though several fields change." : "The matched record keeps its configured decision, amount and reason. Blank amounts remain blank on both sides.";
    const report=new URL("verified-sample/report.html",location.href);report.searchParams.set("comparison",mode);report.searchParams.set("sample",selected);report.hash={"A-001":"pair-3","A-002":"pair-4","A-003":"pair-2","A-004":"pair-1","A-005":"pair-5"}[selected]||"unmatched";
    $("sample-report-link").href=report.pathname+report.search+report.hash;
    if(focus){$("sample-record").focus({preventScroll:true});$("sample-record").scrollIntoView({block:"nearest"});}
  }
  document.querySelectorAll('input[name="comparison"]').forEach(input=>input.addEventListener("change",()=>{mode=input.value;writeState();render();}));
  window.addEventListener("popstate",()=>{readState();render();revealTarget(false);});
  readState();render();
})();
