export const slots=[['morning','Morning (fasting)','Sunrise'],['breakfast','After breakfast','Morning meal'],['lunch','After lunch','Midday meal'],['dinner','After dinner','Evening meal']];
export const slotLabel=key=>slots.find(([id])=>id===key)?.[1]||key;
export const formatDate=iso=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(`${iso}T00:00:00Z`));
export function localDate(){const n=new Date();return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;}
