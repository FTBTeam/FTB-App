import fs from 'fs'
import path from 'path'
import { parse, stringify } from 'yaml'

// This stops macOS 12 users auto-updating to an Electron 44 build that can't run there.
const minMacOsVersion = '22.0.0'

const releaseDir = path.join(process.cwd(), 'release')
const yamlFiles = fs.readdirSync(releaseDir)
  .filter(file => file.endsWith('-mac.yml') || file.endsWith('-mac.yaml'))

if (yamlFiles.length === 0) {
  throw new Error(`No mac update files found in ${releaseDir}`)
}

for (const file of yamlFiles) {
  const filePath = path.join(releaseDir, file)
  const yamlParsed = parse(fs.readFileSync(filePath, 'utf8'))

  yamlParsed.minimumSystemVersion = minMacOsVersion
  fs.writeFileSync(filePath, stringify(yamlParsed), 'utf8')

  console.log(`Set minimumSystemVersion ${minMacOsVersion} in ${filePath}`)
}
