// What build.mjs puts in the page. Without a display the pictures are not
// needed, but the shape of the soldiers is: bullets look for it.
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
module.exports = {
  IMAGES: '{}',
  MODELS: JSON.stringify({
    soldier: readFileSync(join(__dirname, '../assets/soldier.bin'), 'base64'),
  }),
}
