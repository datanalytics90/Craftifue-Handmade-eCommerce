export const isGaId = (id: string) => /^G-[A-Z0-9]{4,20}$/.test(id);

/**
 * Loads Google Analytics 4. Addresses under /admin, /order and /reset-password can carry
 * tokens or staff data, so nothing is sent from them, including after in-app navigation.
 */
export const gaSnippet = (id: string) => String.raw`(function(){
var id=${JSON.stringify(id)},hide=/^\/(admin|order|reset-password)(\/|$)/;
window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
function check(u){window['ga-disable-'+id]=hide.test(new URL(u,location.href).pathname)}
['pushState','replaceState'].forEach(function(m){var o=history[m];history[m]=function(s,t,u){
if(u!=null){gtag('set',{page_referrer:hide.test(location.pathname)?location.origin:location.href});check(u)}
return o.apply(this,arguments)}});
addEventListener('popstate',function(){check(location.href)},true);
check(location.href);
gtag('js',new Date());gtag('config',id);
var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.appendChild(s);
})();`;
