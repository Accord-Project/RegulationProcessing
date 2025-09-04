import { create } from 'xmlbuilder2'

export function writeIdsToString(idsData) {
  const root = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('ids:ids', {
      'xmlns:ids': 'http://standards.buildingsmart.org/IDS',
      'xmlns:xs': 'http://www.w3.org/2001/XMLSchema',
      'xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance',
      'xsi:schemaLocation': 'http://standards.buildingsmart.org/IDS http://standards.buildingsmart.org/IDS/ids.xsd'
    })

  idsData.outputXml(root)

  return root.end({ prettyPrint: true, indent: '  ' })
}
