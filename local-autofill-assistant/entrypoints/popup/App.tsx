function App() {
  return (
    <div className="w-80 p-4">
      <h1 className="text-lg font-semibold text-gray-900">AutoFeel</h1>
      <p className="mt-1 text-sm text-gray-500">
        Privacy-first local autofill &amp; suggestions
      </p>
      <div className="mt-4 border-t pt-3">
        <a
          href={browser.runtime.getURL('/options.html')}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
        >
          Open Settings
        </a>
      </div>
    </div>
  );
}

export default App;
