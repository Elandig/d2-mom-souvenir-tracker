// Project the game onto a phone-sized frame. The camera may be below
// the monitor (pitch), off to one side (yaw) or rotated (roll).
export async function monitorPhoto({ width, height, scale, pitch, yaw, roll, blur, quality, tint }) {
  const image = new Image()
  image.src = 'game.png'
  await image.decode()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  canvas.width = image.width
  canvas.height = image.height
  ctx.drawImage(image, 0, 0)
  const src = ctx.getImageData(0, 0, image.width, image.height).data
  // Supersample before simulating defocus, screen banding and white balance.
  canvas.width = 2 * width
  canvas.height = 2 * height
  const frame = ctx.createImageData(canvas.width, canvas.height)
  for (let v = 0; v < canvas.height; v++) {
    for (let u = 0; u < canvas.width; u++) {
      const dx = (u / 2 - width / 2) / scale
      const dy = (v / 2 - height * 0.4) / scale
      const x = dx + dy * roll
      const y = dy - dx * roll
      const z = 1 - (yaw * x + pitch * y) / 1000
      const a = Math.round(x / z + 557)
      const b = Math.round(y / z + 650)
      const i = 4 * (b * image.width + a)
      const j = 4 * (v * canvas.width + u)
      if (a >= 0 && b >= 0 && a < image.width && b < image.height) {
        const haze = 22 + 15 * Math.cos((v / height) * 4) + 7 * Math.sin(v * 1.4 + u * 0.6)
        frame.data[j] = src[i] * 0.9 + haze
        frame.data[j + 1] = src[i + 1] * 0.94 + haze
        frame.data[j + 2] = src[i + 2] * 1.12 + tint + haze
      }
      frame.data[j + 3] = 255
    }
  }
  ctx.putImageData(frame, 0, 0)
  const result = document.createElement('canvas')
  result.width = width
  result.height = height
  const camera = result.getContext('2d')
  camera.filter = 'blur(' + blur + 'px)'
  camera.drawImage(canvas, 0, 0, width, height)
  return result.toDataURL('image/jpeg', quality).split(',')[1]
}
