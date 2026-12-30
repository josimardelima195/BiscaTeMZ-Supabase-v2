// Capture the one-use browser event even if it arrives before React is ready.
window.addEventListener("beforeinstallprompt",function(event){
 event.preventDefault()
 window.djPrompt=event
 window.dispatchEvent(new Event("dj-available"))
})
window.addEventListener("appinstalled",function(){
 window.djPrompt=null
 window.djInstalled=true
})
if("serviceWorker" in navigator){
 window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})
}
