import * as models from '@/models/ids-models.js'

/**
 * Parses the string content of an IDS file into a structured Ids model.
 * @param {string} xmlContent - The string content of the .ids file.
 * @returns {models.Ids} An instance of the Ids class.
 */
export function parseIdsContent(xmlContent) {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlContent, "application/xml")

  const errorNode = xmlDoc.querySelector("parsererror")
  if (errorNode)
    throw new Error("XML parsing error: " + errorNode.textContent)

  const infoNode = xmlDoc.querySelector("info")

  const info = new models.Info({
    title: infoNode?.querySelector("title")?.textContent,
    copyright: infoNode?.querySelector("copyright")?.textContent,
    version: infoNode?.querySelector("version")?.textContent,
    author: infoNode?.querySelector("author")?.textContent,
    date: infoNode?.querySelector("date")?.textContent,
    purpose: infoNode?.querySelector("purpose")?.textContent,
  })

  const specificationsNode = xmlDoc.querySelector("specifications")

  const specifications = Array.from(specificationsNode?.children || []).map(specElement => {
    const applicabilityNodes = specElement.querySelectorAll("applicability > *")
    const requirementNodes = specElement.querySelectorAll("requirements > *")

    const applicabilityModels = Array.from(applicabilityNodes).map(node => createApplicabilityComponent(node)).filter(Boolean)
    const requirementModels = Array.from(requirementNodes).map(node => createRequirementComponent(node)).filter(Boolean)

    if (applicabilityModels.length === 0 || requirementModels.length === 0) {
      console.warn(`Specification "${specElement.getAttribute('name')}" was skipped because it has no supported applicability or requirement rules.`)
      return null
    }

    return new models.Specification({
      name: specElement.getAttribute("name"),
      ifcVersion: specElement.getAttribute("ifcVersion")?.split(" "),
      identifier: specElement.getAttribute("identifier"),
      applicability: applicabilityModels,
      requirements: requirementModels,
    })
  }).filter(Boolean)

  return new models.Ids({ info, specifications })
}

/**
 * Creates an Applicability component model from a DOM element.
 * The function now receives the component tag (<entity>, <property>) directly.
 * @param {Element} componentElement - The DOM element for the component.
 * @returns {models.Component|null} An instance of a Component class or null if unsupported.
 */
function createApplicabilityComponent(componentElement) {
  const componentType = componentElement.tagName.split(':')[1] || componentElement.tagName

  switch (componentType) {
    case 'entity': {
      const nameContent = componentElement.querySelector('name')?.textContent
      return new models.ApplicabilityEntity({ name: nameContent })
    }
    case 'property': {
      const propData = {
        propertySet: componentElement.getAttribute('propertySet'),
        name: componentElement.getAttribute('name'),
        value: componentElement.querySelector('value')?.textContent
      }
      return new models.ApplicabilityProperty(propData)
    }
    case 'classification': {
      const classData = {
        system: componentElement.getAttribute('system'),
        value: componentElement.querySelector('value')?.textContent
      }
      return new models.ApplicabilityClassification(classData)
    }
    case 'attribute': {
      const attrData = {
        name: componentElement.querySelector('name')?.textContent,
        value: componentElement.querySelector('value')?.textContent
      }
      return new models.ApplicabilityAttribute(attrData)
    }
    case 'material': {
      return new models.ApplicabilityMaterial({ value: componentElement.querySelector('value')?.textContent })
    }
    case 'partOf': {
      const partOfData = { relation: componentElement.getAttribute('relation') }
      const childComponent = componentElement.firstElementChild
      if (childComponent) {
        const parsedChild = createApplicabilityComponent(childComponent)
        if (parsedChild instanceof models.ApplicabilityEntity)
          partOfData.entity = parsedChild

        if (parsedChild instanceof models.ApplicabilityClassification)
          partOfData.classification = parsedChild
      }
      return new models.ApplicabilityPartOf(partOfData)
    }
    default:
      console.warn(`Unsupported applicability component type: ${componentType}`)
      return null
  }
}

/**
 * Creates a Requirement component model from a DOM element.
 * @param {Element} componentElement - The DOM element for the component.
 * @returns {models.Component|null} An instance of a Component class or null if unsupported.
 */
function createRequirementComponent(componentElement) {
  const componentType = componentElement.tagName.split(':')[1] || componentElement.tagName
  const valueNode = componentElement.querySelector('value')
  let value = null

  if (valueNode) {
    const restrictionNode = valueNode.querySelector('restriction')
    if (restrictionNode) {
      value = new models.Restriction({
        baseType: restrictionNode.getAttribute('base'),
        pattern: restrictionNode.querySelector('pattern')?.getAttribute('value'),
        enumeration: Array.from(restrictionNode.querySelectorAll('enumeration')).map(e => e.getAttribute('value'))
      })
    }
    else
      value = valueNode.textContent
  }

  switch (componentType) {
    case 'property': {
      const propData = {
        propertySet: componentElement.getAttribute('propertySet'),
        name: componentElement.getAttribute('name'),
        dataType: componentElement.getAttribute('dataType'),
        value: value
      }
      return new models.RequirementProperty(propData)
    }
    case 'entity': {
      return new models.RequirementEntity({ name: componentElement.querySelector('name')?.textContent })
    }
    case 'attribute': {
      return new models.RequirementAttribute({ name: componentElement.querySelector('name')?.textContent, value })
    }
    case 'classification': {
      return new models.RequirementClassification({ system: componentElement.getAttribute('system'), value })
    }
    case 'material': {
      return new models.RequirementMaterial({ value })
    }
    case 'partOf': {
      const partOfData = { relation: componentElement.getAttribute('relation') }
      const childComponent = componentElement.firstElementChild
      if (childComponent) {
        const parsedChild = createApplicabilityComponent(childComponent)

        if (parsedChild instanceof models.ApplicabilityEntity)
          partOfData.entity = parsedChild

        if (parsedChild instanceof models.ApplicabilityClassification)
          partOfData.classification = parsedChild
      }

      return new models.RequirementPartOf(partOfData)
    }
    default:
      console.warn(`Unsupported requirement component type: ${componentType}`)

      return null
  }
}

