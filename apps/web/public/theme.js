// Runs before first paint so a saved theme never flashes.
try {
  var theme = localStorage.getItem('mindset-theme');
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
} catch (e) {}
