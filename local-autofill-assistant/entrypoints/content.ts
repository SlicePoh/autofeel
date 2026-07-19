export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('AutoFeel content script loaded on:', location.href);
  },
});
