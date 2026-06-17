/* ============================================================
   Local Ollama client (Mistral)
   Talks to your Mac's Ollama. Two ways to reach it:
     1) Vite dev proxy  -> base = '/ollama'  (recommended, no CORS)
     2) Direct          -> base = 'http://localhost:11434'
        (requires OLLAMA_ORIGINS to allow the browser origin)
   ============================================================ */

   const LS_BASE = 'apex.ollama.base'
   const LS_MODEL = 'apex.ollama.model'
   
   export const DEFAULTS = { base: '/ollama', model: 'mistral' }
   
   export function getOllamaConfig() {
     return {
       base: localStorage.getItem(LS_BASE) || DEFAULTS.base,
       model: localStorage.getItem(LS_MODEL) || DEFAULTS.model,
     }
   }
   
   export function setOllamaConfig({ base, model }) {
     if (base != null) localStorage.setItem(LS_BASE, base)
     if (model != null) localStorage.setItem(LS_MODEL, model)
   }
   
   // Returns the list of installed model names, or throws a readable error.
   export async function checkOllama(base) {
     let res
     try {
       res = await fetch(`${base}/api/tags`)
     } catch {
       throw new Error(
         'Could not reach Ollama. Is it running, and is the dev proxy set up (or CORS allowed)?'
       )
     }
     if (!res.ok) throw new Error(`Ollama responded with ${res.status}`)
     const data = await res.json()
     return (data.models || []).map((m) => m.name)
   }
   
   /**
    * Stream a completion from Ollama. Async generator yielding text chunks.
    * Usage:  for await (const chunk of streamGenerate({...})) { ... }
    */
   export async function* streamGenerate({ base, model, system, prompt, signal, temperature = 0.4 }) {
     let res
     try {
       res = await fetch(`${base}/api/generate`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({
           model,
           system,
           prompt,
           stream: true,
           options: { temperature, num_ctx: 8192 },
         }),
         signal,
       })
     } catch {
       throw new Error('Could not reach Ollama. Check it is running and the model is pulled.')
     }
     if (!res.ok) {
       const text = await res.text().catch(() => '')
       throw new Error(`Ollama error ${res.status}: ${text || res.statusText}`)
     }
   
     const reader = res.body.getReader()
     const decoder = new TextDecoder()
     let buffer = ''
     while (true) {
       const { done, value } = await reader.read()
       if (done) break
       buffer += decoder.decode(value, { stream: true })
       let nl
       while ((nl = buffer.indexOf('\n')) >= 0) {
         const line = buffer.slice(0, nl).trim()
         buffer = buffer.slice(nl + 1)
         if (!line) continue
         let obj
         try { obj = JSON.parse(line) } catch { continue }
         if (obj.error) throw new Error(obj.error)
         if (obj.response) yield obj.response
         if (obj.done) return
       }
     }
   }