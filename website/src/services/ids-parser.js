import * as models from '@/models/ids-models.js'

function createApplicabilityComponent(component) {
  const ruleElement = component.firstElementChild;

  if (!ruleElement)
    throw new Error("Empty <applicability> tag found.");

  // const componentType = ruleElement.tagName;
  const componentType = ruleElement.localName;

  const attributes = {};
  for (const attr of ruleElement.attributes) {
    attributes[attr.name] = attr.value;
  }

  switch (componentType) {
    case 'entity': {
      const entityData = {}
      const nameEl = ruleElement.querySelector('name')
      const predefinedTypeEl = ruleElement.querySelector('predefinedType')
      if (nameEl)
        entityData.name = nameEl.textContent

      if (predefinedTypeEl)
        entityData.predefinedType = predefinedTypeEl.textContent

      return new models.ApplicabilityEntity(entityData)
    }
    case 'property':
      return new models.ApplicabilityProperty(attributes)
    case 'classification':
      return new models.ApplicabilityClassification(attributes)
    case 'attribute':
      return new models.ApplicabilityAttribute(attributes)
    case 'material':
      return new models.ApplicabilityMaterial(attributes)
    case 'partOf': {
      console.log("PartOf!!!")

      const partOfData = { relation: attributes.relation }
      const childComponent = ruleElement.firstElementChild;

      if (childComponent) {
        // NOTE:  We need to add a applicability parent tag and insert the entity as a child
        //        here because it's what the createApplicabilityComponent is expecting
        const tempParent = document.createElement('applicability')
        tempParent.appendChild(childComponent.cloneNode(true))

        const parsedChild = createApplicabilityComponent(tempParent)

        if (parsedChild instanceof models.ApplicabilityEntity)
          partOfData.entity = parsedChild

        if (parsedChild instanceof models.ApplicabilityClassification)
          partOfData.classification = parsedChild
      }

      return new models.ApplicabilityPartOf(partOfData)
    }
    default:
      console.log("Default!!!")
      throw new models.ModelValidationError(`Unknown applicability component type: ${componentType}`)
  }
}

function createRequirementComponent(componentElement) {
  const ruleElement = componentElement.firstElementChild

  if (!ruleElement)
    throw new Error("Empty <requirements> tag found.")

  // const componentType = ruleElement.tagName

  const componentType = ruleElement.localName

  const attributes = {}

  for (const attr of ruleElement.attributes) {
    attributes[attr.name] = attr.value
  }

  switch (componentType) {
    case 'property': {
      const propData = {}

      for (const attr of ruleElement.attributes)
        propData[attr.name] = attr.value

      console.log("PropData: ", propData)

      const valueElement = ruleElement.querySelector('value')

      console.log("valueElement: ", valueElement)

      if (valueElement) {
        const restrictionElement = valueElement.firstElementChild

        if (restrictionElement && restrictionElement.localName === 'restriction') {
          const restrictionData = { baseType: restrictionElement.getAttribute('base') }

          for (const child of restrictionElement.children) {
            const key = child.localName

            if (key === 'enumeration') {
              if (!restrictionData.enumeration)
                restrictionData.enumeration = []

              restrictionData.enumeration.push(child.getAttribute('value'))
            }
            else {
              const camelKey = key.replace(/-\w/g, m => m[1].toUpperCase())
              restrictionData[camelKey] = child.getAttribute('value')
            }
          }
          propData.value = new models.Restriction(restrictionData)
        }
        else {
          propData.value = valueElement.textContent.trim()
        }
      }
      return new models.RequirementProperty(propData);
      // console.log("TESTING!!!!")
      // TODO: This is throwing an error about propertySet
      // console.log(new models.RequirementProperty(attributes))
      // return new models.RequirementProperty(attributes)
    }
    case 'entity':
      const entityData = {}
      const nameEl = ruleElement.querySelector('name')
      if (nameEl)
        entityData.name = nameEl.textContent
      return new models.RequirementEntity(entityData)
    case 'attribute':
      return new models.RequirementAttribute(attributes)
    case 'classification':
      return new models.RequirementClassification(attributes)
    case 'material':
      return new models.RequirementMaterial(attributes)
    case 'partOf': {
      console.log("partOf create requirements")

      const attributes = {}

      for (const attr of ruleElement.attributes) {
        attributes[attr.name] = attr.value
      }

      const partOfData = { relation: attributes.relation }
      const childComponent = ruleElement.firstElementChild

      if (childComponent) {
        // We can reuse the applicability parser since the inner structure is the same
        const tempParent = document.createElement('applicability')

        tempParent.appendChild(childComponent.cloneNode(true))
        const parsedChild = createApplicabilityComponent(tempParent)

        if (parsedChild instanceof models.ApplicabilityEntity)
          partOfData.entity = parsedChild

        if (parsedChild instanceof models.ApplicabilityClassification)
          partOfData.classification = parsedChild
      }

      return new models.RequirementPartOf(partOfData)
    }
    default:
      console.log("Default create requirement")
      const attributes = {}

      for (const attr of ruleElement.attributes) {
        attributes[attr.name] = attr.value
      }

      if (componentType === 'attribute')
        return new models.RequirementAttribute(attributes)

      if (componentType === 'classification')
        return new models.RequirementClassification(attributes)

      if (componentType === 'material')
        return new models.RequirementMaterial(attributes)

      throw new models.ModelValidationError(`Unknown requirement component type: ${componentType}`)
  }

}

export async function parseIdsContent(xmlContent) {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlContent, "application/xml")

  // Check for parsing errors
  const parseError = xmlDoc.querySelector("parsererror")

  if (parseError)
    throw new Error(`XML Parsing Error: ${parseError.textContent}`)

  const idsRoot = xmlDoc.querySelector("ids")

  if (!idsRoot)
    throw new Error('No "ids" root element found. The file may not be a valid IDS document')

  const infoElement = idsRoot.querySelector("info")

  const infoData = {
    title: infoElement.querySelector("title")?.textContent,
    copyright: infoElement.querySelector("copyright")?.textContent,
    version: infoElement.querySelector("version")?.textContent,
    author: infoElement.querySelector("author")?.textContent,
    date: infoElement.querySelector("date")?.textContent,
    purpose: infoElement.querySelector("purpose")?.textContent,
  }
  const infoModel = new models.Info(infoData)

  let specificationsModels = []
  const specElements = idsRoot.querySelectorAll("specifications > specification")

  for (const specElement of specElements) {
    const specAttributes = {}
    for (const attr of specElement.attributes) {
      specAttributes[attr.name] = attr.value
    }

    // Process applicability
    const applicabilityElements = specElement.querySelectorAll("applicability")
    // const applicabilityModels = Array.from(applicabilityElements).map(createApplicabilityComponent)
    // NOTE: adding the filter(boolean) to the end of the map lets us ignore the null values from
    //        when we're skipping the partOf section
    // TODO: remove the filter(boolean) part when we're reintroducing the partOf section
    const applicabilityModels = Array.from(applicabilityElements).map(createApplicabilityComponent).filter(Boolean);

    // Process requirements
    const requirementElements = specElement.querySelectorAll("requirements")
    // NOTE: Same as the applicabilityModels, we're ignoring null
    // TODO: Same as applicabilityModels, we need to update this when we add partOf again
    const requirementModels = Array.from(requirementElements).map(createRequirementComponent).filter(Boolean)

    if (applicabilityModels.length === 0 || requirementModels.length === 0) {
      const specName = specElement.getAttribute('name') || 'Unnamed';
      console.warn(`Skipping specification "${specName}" because it has no supported applicability or requirement components.`);
      continue;
    }

    const specModel = new models.Specification({
      ...specAttributes,
      applicability: applicabilityModels,
      requirements: requirementModels,
    })
    specificationsModels.push(specModel)
  }

  return new models.Ids({ info: infoModel, specifications: specificationsModels })
}
