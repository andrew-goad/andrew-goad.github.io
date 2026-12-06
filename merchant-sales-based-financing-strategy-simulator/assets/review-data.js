'use strict';
window.MSBFSensitivitySlices = {};
window.MSBFSensitivity = (() => {
  const studyNames = ['local750', 'take4', 'aws750', 'aws2500', 'aws25000'];
  const booked = ['overlapLow','overlapHigh','fundedIncrementHigh','fundedIncrementLow','netLow','netHigh','surplusLow','surplusHigh'];
  const review = ['n','queueNetLow','queueNetHigh','upliftLow','upliftHigh','surplusUpliftLow','surplusUpliftHigh'];

  function decode(data) {
    const [industries,sources,rows] = data;
    const cells = rows.map(([industry,source,from,to,n,arms]) => ({
      industry:industries[industry],source:sources[source],from,to,n,arms
    }));
    return {cells};
  }
  function loadOne(study) {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.onload = () => resolve(decode(window.MSBFSensitivitySlices[study]));
      script.onerror = () => reject(new Error('The sensitivity data could not be loaded.'));
      script.src = 'assets/review-data/' + study + '.js';
      document.head.appendChild(script);
    });
  }
  async function load(name) {
    const names = name === 'all' ? studyNames : [studyNames.includes(name) ? name : 'local750'];
    const sources = await Promise.all(names.map(loadOne));
    return {studies:Object.fromEntries(names.map((key,i)=>[key,sources[i]]))};
  }
  function blank(keys){return Object.fromEntries(keys.map(k=>[k,0]));}
  function sum(dataset,scope,transition) {
    let n=0;
    const sides = [blank(booked),blank(booked)];
    const queues = [0,1].map(()=>({all:blank(review),counteroffer:blank(review),underwriting:blank(review)}));
    const studies = scope.study==='all' ? Object.values(dataset.studies) : [dataset.studies[scope.study]];
    for(const study of studies) for(const c of study.cells) {
      if((scope.industry && c.industry!==scope.industry)||(scope.source && c.source!==scope.source)||(transition && c.from+','+c.to!==transition)) continue;
      n+=c.n;
      c.arms.forEach(([book,proposal],i)=>{
        booked.forEach((key,j)=>{sides[i][key]+=book[j];});
        if(!proposal)return;
        const sideRoute = i===0 ? c.from : c.to;
        const group = sideRoute===2 ? queues[i].counteroffer : queues[i].underwriting;
        review.forEach((k,j)=>{group[k]+=proposal[j];queues[i].all[k]+=proposal[j];});
      });
    }
    return {n,sides,queues};
  }
  return {load,decode,sum};
})();
