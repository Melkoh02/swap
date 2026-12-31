import { ACCEPT } from '../convert/formats'
import { addFiles } from '../store'

export function pickFiles() {
  // iPhones turn HEIC photos into JPG unless the endings are asked for by name.
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: ACCEPT, multiple: true })
  input.onchange = () => addFiles([...(input.files ?? [])])
  input.click()
}
