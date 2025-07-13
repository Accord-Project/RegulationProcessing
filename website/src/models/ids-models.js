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
      throw new TypeError('Abstract class "Component" cannot be instantiated directly.')
    }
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
}

/**
 * entity applicability.
 */
class ApplicabilityEntity extends Component {
  constructor({ name, predefinedType, partOf }) {
    super()
    if (!name && !predefinedType && !partOf) {
      throw new ModelValidationError('ApplicabilityEntity requires one at least name, predefinedType, or partOf')
    }
    // TODO: validated against IfcEntityType
    this.name = name
    this.predefinedType = predefinedType
    this.partOf = partOf instanceof ApplicabilityPartOf ? partOf : undefined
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
}

/**
 * material applicability.
 */
class ApplicabilityMaterial extends Component {
  constructor({ value }) {
    super()
    if (!value)
      throw new ModelValidationError('ApplicabilityMaterial requires a `value`.')

    this.value = value;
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
      throw new ModelValidationError('ApplicabilityPartOf `classification` must be an instance of ApplicabilityClassification.')

    this.entity = entity
    this.classification = classification
    this.relation = relation;
  }
}



/**
 * base class for Requirement components
 */
class RequirementComponent extends Component {
  constructor(value) {
    super();
    if (value && !(typeof value === 'string' || value instanceof Restriction))
      throw new ModelValidationError('Requirement value must be a string or an instance of Restriction.')

    this.value = value
  }
}

/**
 * property requirements.
 */
class RequirementProperty extends RequirementComponent {
  constructor({ propertySet, name, value, dataType }) {
    super(value); // Pass value to the base class constructor
    if (!propertySet)
      throw new ModelValidationError('RequirementProperty requires a `propertySet`.')

    if (!name)
      throw new ModelValidationError('RequirementProperty requires a `name`.')

    if (dataType && !Enums.IfcDataType.includes(dataType))
      throw new ModelValidationError(`Invalid IfcDataType: ${dataType}`)

    this.propertySet = propertySet
    this.name = name
    this.dataType = dataType
  }
}

// TODO:
// - RequirementEntity
// - RequirementAttribute
// - RequirementClassification
// - RequirementMaterial
// - RequirementPartOf


/**
 * info element.
 */
class Info {
  constructor({ title, copyright, version, author, date, purpose, milestone, description }) {
    if (!title)
      throw new ModelValidationError('Info requires a `title`.')

    this.title = title
    this.copyright = copyright
    this.version = version
    this.author = author
    this.date = date
    this.purpose = purpose
    this.milestone = milestone
    this.description = description
  }
}

/**
 * specification> element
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
      versions.forEach(v => {
        if (!Enums.IfcVersion.includes(v))
          throw new ModelValidationError(`Invalid IfcVersion: ${v}`)
      })
      this.ifcVersion = versions
    }

    // Ensure all items in the arrays are valid component instances
    applicability.forEach(f => {
      if (!(f instanceof Component))
        throw new ModelValidationError('All applicability items must be instances of a Component class')
    });
    requirements.forEach(f => {
      if (!(f instanceof Component))
        throw new ModelValidationError('All requirements items must be instances of a Component class')
    })

    this.applicability = applicability
    this.requirements = requirements
  }
}

/**
 * ids element
 */
class Ids {
  constructor({ info, specifications }) {
    if (!info || !(info instanceof Info))
      throw new ModelValidationError('IDS requires an `info` object of class Info.')

    this.info = info

    if (specifications) {
      if (!Array.isArray(specifications))
        throw new ModelValidationError('`specifications` must be an array.')

      specifications.forEach(s => {
        if (!(s instanceof Specification))
          throw new ModelValidationError('All specifications must be instances of the Specification class.')
      });
      this.specifications = specifications
    }
    else
      this.specifications = []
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
}
