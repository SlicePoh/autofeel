export default defineBackground(() => {
  console.log('AutoFeel background loaded', { id: browser.runtime.id });
});
