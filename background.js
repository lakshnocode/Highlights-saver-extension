/* background.js - service worker
   Listens for messages to summarize text using OpenAI.
   It reads the OpenAI API key from chrome.storage.local (openai_api_key).
*/
self.addEventListener('install', () => {
  // service worker installed
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === 'summarize') {
    const text = message.text || '';
    chrome.storage.local.get({openai_api_key: ''}, async (res) => {
      const key = res.openai_api_key || '';
      if (!key) {
        sendResponse({error: 'No OpenAI API key set in popup.'});
        return;
      }
      try {
        const body = {
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: "You are a helpful assistant. Provide a concise 2-4 sentence summary." },
            { role: "user", content: text }
          ],
          max_tokens: 150,
          temperature: 0.3
        };
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + key
          },
          body: JSON.stringify(body)
        });
        if (!resp.ok) {
          const txt = await resp.text();
          sendResponse({error: 'OpenAI error: ' + resp.status + ' ' + txt});
          return;
        }
        const data = await resp.json();
        const summary = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
          ? data.choices[0].message.content.trim()
          : (data.choices && data.choices[0] && data.choices[0].text) || '';
        sendResponse({summary});
      } catch (err) {
        sendResponse({error: String(err)});
      }
    });
    return true; // indicate async
  }
});
