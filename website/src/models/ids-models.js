class ModelValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = "ModelValidationError"
  }
}

const Enums = {
  IfcVersion: Object.freeze(['IFC2X3', 'IFC4', 'IFC4X1', 'IFC4X2', 'IFC4X3']),
  IfcDataType: Object.freeze(['IfcLabel', 'IfcText', 'IfcInteger', 'IfcBoolean', 'IfcReal',
    'IfcIdentifier', 'IfcDate', 'IfcDuration', 'IfcTimeStamp', 'IfcAreaMeasure'
  ]),
  RelationType: Object.freeze(['contains', 'aggregates', 'isContainedIn', 'isAggregatedIn']),
}

/*
 * Abstract class
 * NOTE: Might be overkill here might delete later
 */
class Component {
  constructor() {
    if (this.constructor === Component) {
      throw new TypeError('Abstract class Component cannot be instantiated directly.')
    }
  }

  outputXml(parentNode) {
    throw new Error(`outputXml() method not implemented for ${this.constructor.name}`)
  }
}

/**
 * restriction element
 */
class Restriction {
  constructor({ baseType, enumeration, pattern, minLength, maxLength, minInclusive, maxInclusive, minExclusive, maxExclusive } = {}) {
    this.baseType = baseType
    this.enumeration = enumeration
    this.pattern = pattern
    this.minLength = minLength
    this.maxLength = maxLength
    this.minInclusive = minInclusive
    this.maxInclusive = maxInclusive
    this.minExclusive = minExclusive
    this.maxExclusive = maxExclusive
  }

  outputXml(parent) {
    console.log("Output To XML", parent)

    const valueNode = parent.ele('ids:value')
    const restrictionNode = valueNode.ele('xs:restriction', { base: this.baseType })

    if (this.pattern)
      restrictionNode.ele('xs:pattern', { value: this.pattern })

    if (this.enumeration) {
      this.enumeration.forEach(val => restrictionNode.ele('xs:enumeration', { value: val }))
    }
  }
}

/**
 * entity applicability.
 */
class ApplicabilityEntity extends Component {
  constructor({ name, predefinedType, partOf }) {
    super()

    if (!name && !predefinedType && !partOf)
      throw new ModelValidationError('ApplicabilityEntity requires one at least name, predefinedType, or partOf')

    // TODO: validated against IfcEntityType
    this.name = name
    this.predefinedType = predefinedType
    this.partOf = partOf instanceof ApplicabilityPartOf ? partOf : undefined
  }

  outputXml(parentNode) {
    const appNode = parentNode.ele('ids:applicability')
    const entityNode = appNode.ele('ids:entity')

    if (this.name)
      entityNode.ele('ids:name').txt(this.name)

  }
}

/**
 * attribute applicability
 */
class ApplicabilityAttribute extends Component {
  constructor({ name, value }) {
    super()

    if (!name)
      throw new ModelValidationError('ApplicabilityAttribute requires a name')

    if (value === undefined || value === null)
      throw new ModelValidationError('ApplicabilityAttribute requires a value')

    this.name = name
    this.value = value
  }

  outputXml(parentNode) {
    const appNode = parentNode.ele('ids:applicability')
    appNode.ele('ids:attribute', { name: this.name, value: this.value })
  }
}

/**
 * classification applicability.
 */
class ApplicabilityClassification extends Component {
  constructor({ system, value }) {
    super()

    if (!value)
      throw new ModelValidationError('ApplicabilityClassification requires a value')

    this.system = system
    this.value = value
  }

  outputXml(parentNode) {
    const appNode = parentNode.ele("ids:Applicability")

    appNode.ele("ids:classification", { system: this.system, value: this.value })
  }
}

/**
 * property1 applicability.
 */
class ApplicabilityProperty extends Component {
  constructor({ propertySet, name, value }) {
    super()
    if (!propertySet)
      throw new ModelValidationError('ApplicabilityProperty requires a propertySet')

    if (!name)
      throw new ModelValidationError('ApplicabilityProperty requires a name')

    if (value === undefined || value === null)
      throw new ModelValidationError('ApplicabilityProperty requires a value')

    this.propertySet = propertySet
    this.name = name
    this.value = value
  }

  outputXml(parentNode) {
    const appNode = parentNode.ele('ids:applicability')

    const propNode = appNode.ele('ids:property', { propertySet: this.propertySet, name: this.name })

    if (this.value)
      propNode.ele('ids:value').txt(this.value)
  }
}

/**
 * material applicability.
 */
class ApplicabilityMaterial extends Component {
  constructor({ value }) {
    super()
    if (!value)
      throw new ModelValidationError('ApplicabilityMaterial requires a value.')

    this.value = value
  }

  outputXml(parentNode) {
    const materialNode = parentNode.ele('ids:material')
    materialNode.ele('ids:value').txt(this.value)
  }
}

/**
 * partOf applicability.
 */
class ApplicabilityPartOf extends Component {
  constructor({ entity, classification, relation }) {
    super()

    if (!entity && !classification)
      throw new ModelValidationError('ApplicabilityPartOf requires atleast entity or classification')

    if (entity && !(entity instanceof ApplicabilityEntity))
      throw new ModelValidationError('ApplicabilityPartOf entity must be an instance of ApplicabilityEntity')

    if (classification && !(classification instanceof ApplicabilityClassification))
      throw new ModelValidationError('ApplicabilityPartOf classification must be an instance of ApplicabilityClassification.')

    this.entity = entity
    this.classification = classification
    this.relation = relation
  }

  outputXml(parentNode) {
    const appNode = parentNode.ele('ids:applicability')
    const partOfNode = appNode.ele('ids:partOf', { relation: this.relation })

    if (this.entity) {
      const entityNode = partOfNode.ele('ids:entity')

      if (this.entity.name)
        entityNode.ele('ids:name').txt(this.entity.name)
    }
    if (this.classification)
      partOfNode.ele('ids:classification', { system: this.classification.system, value: this.classification.value })

  }
}

/**
 * base class for Requirement components
 */
class RequirementComponent extends Component {
  constructor(value) {
    super()

    if (value && !(typeof value === 'string' || value instanceof Restriction))
      throw new ModelValidationError('Requirement value must be a string or an instance of Restriction.')

    this.value = value
  }
}

class RequirementPartOf extends RequirementComponent {
  constructor(data = {}) {
    super()

    if (!data.entity && !data.classification)
      throw new ModelValidationError('RequirementPartOf requires one of entity or classification.')

    this.entity = data.entity
    this.classification = data.classification
    this.relation = data.relation
  }

  outputXml(parentNode) {
    const reqNode = parentNode.ele('ids:requirements')
    const partOfNode = reqNode.ele('ids:partOf', { relation: this.relation })

    if (this.entity) {
      const entityNode = partOfNode.ele('ids:entity')

      if (this.entity.name)
        entityNode.ele('ids:name').txt(this.entity.name)
    }

    if (this.classification)
      partOfNode.ele('ids:classification', { system: this.classification.system, value: this.classification.value })
  }
}

/**
 * property requirements.
 */
class RequirementProperty extends RequirementComponent {
  constructor({ propertySet, name, value, dataType }) {
    super(value)

    if (!propertySet)
      throw new ModelValidationError('RequirementProperty requires a propertySet.')

    if (!name)
      throw new ModelValidationError('RequirementProperty requires a name.')

    if (dataType && !Enums.IfcDataType.includes(dataType))
      throw new ModelValidationError(`Invalid IfcDataType: ${dataType}`)

    this.propertySet = propertySet
    this.name = name
    this.dataType = dataType
  }

  outputXml(parentNode) {
    const reqNode = parentNode.ele('ids:requirements')
    const propNode = reqNode.ele('ids:property', { propertySet: this.propertySet, name: this.name, dataType: this.dataType })

    if (this.value) {
      if (this.value instanceof Restriction)
        this.value.outputXml(propNode)
      else
        propNode.ele('ids:value').txt(this.value)
    }
  }
}

/**
 * info element.
 */
class Info {
  constructor({ title, copyright, version, author, date, purpose, milestone, description }) {
    if (!title)
      throw new ModelValidationError('Info requires a title.')

    this.title = title
    this.copyright = copyright
    this.version = version
    this.author = author
    this.date = date
    this.purpose = purpose
    this.milestone = milestone
    this.description = description
  }

  outputXml(parentNode) {
    const infoNode = parentNode.ele('ids:info')

    if (this.title)
      infoNode.ele('ids:title').txt(this.title)

    if (this.copyright)
      infoNode.ele('ids:copyright').txt(this.copyright)

    if (this.version)
      infoNode.ele('ids:version').txt(this.version)

    if (this.author)
      infoNode.ele('ids:author').txt(this.author)

    if (this.date)
      infoNode.ele('ids:date').txt(this.date)

    if (this.purpose)
      infoNode.ele('ids:purpose').txt(this.purpose)
  }
}

/**
 * specification element
 */
class Specification {
  constructor({ name, identifier, description, ifcVersion, applicability, requirements }) {
    if (!name)
      throw new ModelValidationError('Specification requires a name')

    if (!applicability || !Array.isArray(applicability) || applicability.length === 0)
      throw new ModelValidationError('Specification requires at least one applicability component')

    if (!requirements || !Array.isArray(requirements) || requirements.length === 0)
      throw new ModelValidationError('Specification requires at least one requirement component')

    this.name = name
    this.identifier = identifier
    this.description = description

    if (ifcVersion) {
      const versions = Array.isArray(ifcVersion) ? ifcVersion : [ifcVersion]

      versions.forEach(version => {
        if (!Enums.IfcVersion.includes(version))
          throw new ModelValidationError(`Invalid IfcVersion: ${version}`)
      })

      this.ifcVersion = versions
    }

    applicability.forEach(f => {
      if (!(f instanceof Component))
        throw new ModelValidationError('All applicability items must be instances of a Component class')
    })

    requirements.forEach(f => {
      if (!(f instanceof Component))
        throw new ModelValidationError('All requirements items must be instances of a Component class')
    })

    this.applicability = applicability
    this.requirements = requirements
  }

  outputXml(parentNode) {
    const specNode = parentNode.ele('ids:specification', {
      name: this.name,
      ifcVersion: Array.isArray(this.ifcVersion) ? this.ifcVersion.join(' ') : this.ifcVersion,
      identifier: this.identifier
    })

    this.applicability.forEach(app => app.outputXml(specNode))
    this.requirements.forEach(req => req.outputXml(specNode))
  }
}

/**
 * ids element
 */
class Ids {
  constructor({ info, specifications }) {
    if (!info || !(info instanceof Info))
      throw new ModelValidationError('IDS requires an info object of class Info.')

    this.info = info

    if (specifications) {
      if (!Array.isArray(specifications))
        throw new ModelValidationError('specifications must be an array.')

      specifications.forEach(s => {
        if (!(s instanceof Specification))
          throw new ModelValidationError('All specifications must be instances of the Specification class.')
      })
      this.specifications = specifications
    }
    else
      this.specifications = []
  }

  outputXml(parentNode) {
    this.info.outputXml(parentNode)

    if (this.specifications && this.specifications.length > 0) {
      const specsNode = parentNode.ele('ids:specifications')
      this.specifications.forEach(spec => spec.outputXml(specsNode))
    }
  }
}

class RequirementAttribute extends Component {
  constructor({ name, value }) {
    super()

    if (!name)
      throw new ModelValidationError('RequirementAttribute requires a name')

    this.name = name
    this.value = value
  }

  outputXml(parentNode) {
    const attrNode = parentNode.ele('ids:attribute')
    attrNode.ele('ids:name').txt(this.name)

    if (this.value)
      attrNode.ele('ids:value').txt(this.value)
  }
}

class RequirementClassification extends Component {
  constructor({ system, value }) {
    super()
    if (!value)
      throw new ModelValidationError('RequirementClassification requires a value')

    this.system = system
    this.value = value
  }

  outputXml(parentNode) {
    const classNode = parentNode.ele('ids:classification')

    if (this.system)
      classNode.att('system', this.system)

    classNode.ele('ids:value').txt(this.value)
  }
}

class RequirementEntity extends Component {
  constructor({ name, predefinedType }) {
    super()
    if (!name)
      throw new ModelValidationError('RequirementEntity requires a name')

    this.name = name
    this.predefinedType = predefinedType
  }

  outputXml(parentNode) {
    const entityNode = parentNode.ele('ids:entity')

    if (this.name)
      entityNode.ele('ids:name').txt(this.name)

    if (this.predefinedType)
      entityNode.ele('ids:predefinedType').txt(this.predefinedType)
  }
}

class RequirementMaterial extends RequirementComponent {
  constructor({ value }) {
    super(value)
  }

  outputXml(parentNode) {
    const materialNode = parentNode.ele('ids:material')

    if (this.value instanceof Restriction)
      this.value.outputXml(materialNode)
    else if (this.value)
      materialNode.ele('ids:value').txt(this.value)
  }
}

// Export all the classes for use in other modules
export {
  ModelValidationError,
  Enums,
  Restriction,
  Component, // Exporting the base class can be useful
  ApplicabilityEntity,
  ApplicabilityAttribute,
  ApplicabilityClassification,
  ApplicabilityProperty,
  ApplicabilityMaterial,
  ApplicabilityPartOf,
  RequirementComponent,
  RequirementProperty,
  Info,
  Specification,
  Ids,
  RequirementPartOf,
  RequirementAttribute,
  RequirementClassification,
  RequirementEntity,
  RequirementMaterial
}
