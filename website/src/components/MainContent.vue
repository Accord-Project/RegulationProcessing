<template>
  <v-container>
    <v-row justify="center">
      <v-col cols="12" md="10" lg="8">

        <v-card elevation="2">
          <v-card-title class="text-h4 pa-5 bg-primary">
            IDS File Processor
          </v-card-title>
          <v-card-subtitle class="pa-4 text-body-1">
            Submit an IDS file to be processed by the client-side engine.
          </v-card-subtitle>

          <v-divider></v-divider>

          <v-card-text class="pa-5">
            <v-form @submit.prevent="handleFileSubmit">
              <v-file-input v-model="selectedFile" label="Select an IDS file" variant="outlined" accept=".ids, .xml"
                prepend-icon="mdi-file-document-outline" show-size :rules="[rules.required]">
              </v-file-input>

              <v-btn :disabled="!selectedFile || isLoading" :loading="isLoading" type="submit" color="primary"
                variant="flat" block size="large" class="mt-4">
                Analyze File
              </v-btn>
            </v-form>
          </v-card-text>
        </v-card>

        <v-alert v-if="error" type="error" class="mt-6" prominent border="start" closable @click:close="error = null">
          <h3 class="text-h6">An Error Occurred</h3>
          {{ error }}
        </v-alert>

        <v-card v-if="viewMode === 'report'" class="mt-6" elevation="2">
          <v-card-title class="bg-grey-lighten-3">
            Parsing Report
          </v-card-title>
          <v-card-text class="pa-5">
            <v-alert v-if="error" type="error" prominent border="start" class="mb-4">
              <h3 class="text-h6">Parsing Failed</h3>
              <p>The selected file could not be processed. This is likely due to an unsupported feature or a malformed
                structure.</p>
              <p class="font-weight-bold mt-2">Error Details: {{ errorMessage }}</p>
            </v-alert>
            <v-alert v-if="idsData" type="success" prominent border="start">
              <h3 class="text-h6">File Parsed Successfully!</h3>
              Found {{ idsData.specifications.length }} supported specification(s) in "{{ idsData.info.title }}".
            </v-alert>
          </v-card-text>
          <v-card-actions v-if="idsData" class="pa-5">
            <v-btn @click="enterEditMode" color="secondary" variant="flat" block size="large">
              <v-icon left>mdi-pencil</v-icon>
              Edit This Data
            </v-btn>
          </v-card-actions>
        </v-card>

        <!-- Editor UI -->
        <v-card v-if="viewMode === 'edit'" class="mt-6" elevation="2">
          <v-form @submit.prevent="handleEditFormSubmit">
            <v-card-title class="text-h5 pa-5 bg-secondary">
              Edit & Validate IDS Content
            </v-card-title>
            <v-card-text class="pa-5">
              <!-- Info Block -->
              <p class="text-h6 mb-2">Document Info</p>
              <v-text-field v-model="form.info.title" label="Document Title" variant="outlined" density="compact"
                :rules="[rules.notEmpty]"></v-text-field>
              <v-text-field v-model="form.info.author" label="Author" variant="outlined"
                density="compact"></v-text-field>
              <v-divider class="my-6"></v-divider>

              <div v-for="(spec, index) in form.specifications" :key="index" class="mb-6 pa-4 border rounded">
                <p class="text-h6 mb-2">Specification {{ index + 1 }}</p>
                <v-text-field v-model="spec.name" label="Specification Name" variant="outlined" density="compact"
                  :rules="[rules.notEmpty]"></v-text-field>
                <v-select v-model="spec.ifcVersion" :items="ifcVersionOptions" label="IFC Version" variant="outlined"
                  density="compact"></v-select>
                <v-divider class="my-4"></v-divider>

                <div class="d-flex justify-space-between align-center mb-2">
                  <p class="text-subtitle-1 font-weight-bold">Applies To (Applicability)</p>
                  <v-menu>
                    <template v-slot:activator="{ props }">
                      <v-btn v-bind="props" size="small" color="blue" variant="tonal">Add</v-btn>
                    </template>
                    <v-list dense>
                      <v-list-item @click="addApplicabilityComponent(index, 'Entity')" title="Entity"></v-list-item>
                      <v-list-item @click="addApplicabilityComponent(index, 'Property')" title="Property"></v-list-item>
                      <v-list-item @click="addApplicabilityComponent(index, 'Classification')"
                        title="Classification"></v-list-item>
                      <v-list-item @click="addApplicabilityComponent(index, 'Attribute')"
                        title="Attribute"></v-list-item>
                      <v-list-item @click="addApplicabilityComponent(index, 'Material')" title="Material"></v-list-item>
                    </v-list>
                  </v-menu>
                </div>
                <div v-for="(app, appIndex) in spec.applicability" :key="`app-${appIndex}`"
                  class="mb-3 pa-2 border-l-4 d-flex align-center">
                  <div class="flex-grow-1">
                    <!-- Entity -->
                    <div v-if="isApplicabilityType(app, 'Entity')">
                      <p class="text-caption">Entity</p>
                      <v-text-field v-model="app.name" label="IFC Entity Name" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <!-- Property -->
                    <div v-else-if="isApplicabilityType(app, 'Property')">
                      <p class="text-caption">Property</p>
                      <v-text-field v-model="app.propertySet" label="Property Set" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                      <v-text-field v-model="app.name" label="Property Name" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                      <v-text-field v-model="app.value" label="Property Value" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <!-- Classification -->
                    <div v-else-if="isApplicabilityType(app, 'Classification')">
                      <p class="text-caption">Classification</p>
                      <v-text-field v-model="app.system" label="System" variant="outlined"
                        density="compact"></v-text-field>
                      <v-text-field v-model="app.value" label="Value" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <!-- NEW: Attribute Editor -->
                    <div v-else-if="isApplicabilityType(app, 'Attribute')">
                      <p class="text-caption">Attribute</p>
                      <v-text-field v-model="app.name" label="Attribute Name" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                      <v-text-field v-model="app.value" label="Attribute Value" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <!-- NEW: Material Editor -->
                    <div v-else-if="isApplicabilityType(app, 'Material')">
                      <p class="text-caption">Material</p>
                      <v-text-field v-model="app.value" label="Material Value" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <!-- PartOf -->
                    <div v-else-if="isApplicabilityType(app, 'PartOf')">
                      <p class="text-caption">Part Of</p>
                      <div class="ml-4">
                        <p class="text-caption">Entity within PartOf</p>
                        <v-text-field v-if="app.entity" v-model="app.entity.name" label="Parent Entity Name"
                          variant="outlined" density="compact" :rules="[rules.notEmpty]"></v-text-field>
                      </div>
                    </div>
                  </div>
                  <v-btn @click="deleteApplicabilityComponent(index, appIndex)" icon="mdi-delete" variant="text"
                    color="red" size="small" class="ml-2"></v-btn>
                </div>

                <v-divider class="my-4"></v-divider>

                <!-- Requirements Editor -->
                <div class="d-flex justify-space-between align-center mb-2">
                  <p class="text-subtitle-1 font-weight-bold">Requirements</p>
                  <v-menu>
                    <template v-slot:activator="{ props }">
                      <v-btn v-bind="props" size="small" color="green" variant="tonal">Add</v-btn>
                    </template>
                    <v-list>
                      <v-list-item @click="addRequirementComponent(index, 'Property')">Property</v-list-item>
                      <v-list-item @click="addRequirementComponent(index, 'Entity')">Entity</v-list-item>
                      <v-list-item @click="addRequirementComponent(index, 'Attribute')">Attribute</v-list-item>
                      <v-list-item
                        @click="addRequirementComponent(index, 'Classification')">Classification</v-list-item>
                      <v-list-item @click="addRequirementComponent(index, 'Material')">Material</v-list-item>
                    </v-list>
                  </v-menu>
                </div>

                <div v-for="(req, reqIndex) in spec.requirements" :key="`req-${reqIndex}`"
                  class="mb-3 pa-2 border-l-4 d-flex align-center">
                  <div class="flex-grow-1">
                    <div v-if="isRequirementType(req, 'Property')">
                      <p class="text-caption">Property</p>
                      <v-text-field v-model="req.propertySet" label="Property Set" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                      <v-text-field v-model="req.name" label="Property Name" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                      <div v-if="typeof req.value === 'object' && req.value !== null"
                        class="pa-2 border rounded bg-grey-lighten-5">
                        <p class="text-caption font-weight-bold">Complex Restriction:</p>
                        <p v-if="req.value.pattern" class="text-caption ml-2">Pattern: <code>{{ req.value.pattern
                            }}</code></p>
                        <p v-if="req.value.enumeration" class="text-caption ml-2">Enumeration: {{
                          req.value.enumeration.length }}
                          value(s)</p>
                        <v-btn @click="openRestrictionEditor(req.value)" color="grey" variant="tonal" size="small"
                          class="mt-2">
                          Edit Restriction
                        </v-btn>
                      </div>
                      <v-text-field v-else v-model="req.value" label="Simple Value" variant="outlined"
                        density="compact"></v-text-field>
                    </div>
                    <div v-else-if="isRequirementType(req, 'Entity')">
                      <p class="text-caption">Entity</p>
                      <v-text-field v-model="req.name" label="Entity Name" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <div v-else-if="isRequirementType(req, 'Attribute')">
                      <p class="text-caption">Attribute</p>
                      <v-text-field v-model="req.name" label="Attribute Name" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                      <v-text-field v-model="req.value" label="Attribute Value" variant="outlined"
                        density="compact"></v-text-field>
                    </div>
                    <div v-else-if="isRequirementType(req, 'Classification')">
                      <p class="text-caption">Classification</p>
                      <v-text-field v-model="req.system" label="System" variant="outlined"
                        density="compact"></v-text-field>
                      <v-text-field v-model="req.value" label="Classification Value" variant="outlined"
                        density="compact" :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <div v-else-if="isRequirementType(req, 'Material')">
                      <p class="text-caption">Material</p>
                      <v-text-field v-model="req.value" label="Material Value" variant="outlined" density="compact"
                        :rules="[rules.notEmpty]"></v-text-field>
                    </div>
                    <div v-else-if="isRequirementType(req, 'PartOf')">
                      <p class="text-caption">Part Of</p>
                      <div class="ml-4">
                        <p class="text-caption">Entity within PartOf</p>
                        <v-text-field v-if="req.entity" v-model="req.entity.name" label="Parent Entity Name"
                          variant="outlined" density="compact" :rules="[rules.notEmpty]"></v-text-field>
                      </div>
                    </div>
                  </div>
                  <v-btn @click="deleteRequirementComponent(index, reqIndex)" icon="mdi-delete" variant="text"
                    color="red" size="small" class="ml-2"></v-btn>
                </div>
              </div>
            </v-card-text>

            <v-divider></v-divider>

            <v-card-actions class="pa-5">
              <v-btn type="submit" color="secondary" variant="flat" block size="large">
                <v-icon left>mdi-check-circle-outline</v-icon>
                Re-Validate Changes
              </v-btn>
            </v-card-actions>
          </v-form>
        </v-card>

        <v-alert v-if="validationMessage" :type="validationStatus" class="mt-4" prominent border="start" closable
          @click:close="validationMessage = null">
          <h3 class="text-h6">{{ validationStatus === 'success' ? 'Validation Successful!' : 'Validation Error' }}</h3>
          {{ validationMessage }}
          <template v-if="validationStatus === 'success'">
            <v-divider class="my-3"></v-divider>
            <v-btn @click="downloadFile" color="white" variant="outlined">
              <v-icon left>mdi-download</v-icon>
              Download Corrected IDS File
            </v-btn>
          </template>
        </v-alert>

        <div v-if="idsData" class="mt-6">
          <v-card elevation="2">
            <v-card-title class="bg-grey-lighten-3">
              Processing Results
            </v-card-title>
            <v-card-text class="pa-5">
              <div class="mb-4">
                <p class="text-h6">{{ idsData.info.title }}</p>
                <p class="text-body-2 text-medium-emphasis">
                  By {{ idsData.info.author || 'Unknown' }} - Version {{ idsData.info.version || 'N/A' }}
                </p>
              </div>

              <v-divider class="mb-4"></v-divider>

              <p class="text-subtitle-1 font-weight-bold">
                Found {{ idsData.specifications.length }} Specification
              </p>

              <div v-for="(spec, index) in idsData.specifications" :key="index" class="mt-4 pa-4 border rounded">
                <p class="text-body-1 font-weight-bold">{{ spec.name }}</p>
                <p v-if="spec.ifcVersion" class="text-caption text-medium-emphasis">
                  IFC Version(s): {{
                    Array.isArray(spec.ifcVersion) ? spec.ifcVersion.join(', ') : spec.ifcVersion
                  }}
                </p>

                <div class="mt-2">
                  <p class="text-subtitle-2">Applies To:</p>
                  <v-chip v-for="(app, appIdx) in spec.applicability" :key="`app-${appIdx}`" size="small"
                    class="mr-2 mt-1" color="blue-lighten-5" text-color="blue-darken-2">
                    <span v-if="app.constructor.name === 'ApplicabilityPartOf'">
                      PartOf: {{ app.entity ? app.entity.name : (app.classification ? app.classification.value : 'N/A')
                      }}
                    </span>
                    <span v-else>
                      {{ app.constructor.name.replace('Applicability', '') }}: {{ app.name }}
                    </span>
                  </v-chip>
                </div>

                <div class="mt-3">
                  <p class="text-subtitle-2">Requires:</p>
                  <v-chip v-for="(req, reqIdx) in spec.requirements" :key="`req-${reqIdx}`" size="small"
                    class="mr-2 mt-1" color="green-lighten-5" text-color="green-darken-2">
                    {{ req.constructor.name.replace('Requirement', '') }}: {{ req.propertySet ?
                      `${req.propertySet}/${req.name}` : req.name }}
                  </v-chip>
                </div>
              </div>
            </v-card-text>
          </v-card>
        </div>

        <RestrictionEditor :is-open="isRestrictionEditorOpen" :restriction="currentRestriction"
          @close="closeRestrictionEditor" @save="handleSaveRestriction" />
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
import { ref } from 'vue'
import { parseIdsContent } from '@/services/ids-parser'
import {
  Ids,
  Info,
  Specification,
  Restriction,
  ModelValidationError,
  Enums,
  ApplicabilityEntity,
  ApplicabilityProperty,
  ApplicabilityClassification,
  ApplicabilityAttribute,
  ApplicabilityMaterial,
  ApplicabilityPartOf,
  RequirementProperty,
  RequirementEntity,
  RequirementAttribute,
  RequirementClassification,
  RequirementMaterial,
  RequirementPartOf
} from '@/models/ids-models.js';
import { writeIdsToString } from '@/services/ids-writer'
import RestrictionEditor from './RestrictionEditor.vue'

// State
const selectedFile = ref(null)
const isLoading = ref(false)
const error = ref(null)
const idsData = ref(null)

// Record the mode the user is currently in View, edit or initiral states
const viewMode = ref('initial')

const validationMessage = ref(null)
const validationStatus = ref('success')

const form = reactive({ info: {}, specifications: [] })
const ifcVersionOptions = Enums.IfcVersion

const downloadableContent = ref(null)

const isRestrictionEditorOpen = ref(false)
const currentRestriction = ref(null)
let restrictionTarget = null

// Rules
const rules = {
  required: value => (value && value.length > 0) || 'An IDS file is required.',
  notEmpty: value => !!value || 'This field cannot be empty.'
}

// handlers
const isApplicabilityType = (appData, type) => {
  if (type === 'Property')
    return 'propertySet' in appData

  if (type === 'Classification')
    return 'system' in appData

  if (type === 'Attribute')
    return 'name' in appData && 'value' in appData && !('propertySet' in appData) && !('system' in appData)

  if (type === 'Material')
    return 'value' in appData && !('name' in appData) && !('system' in appData) && !('propertySet' in appData)

  if (type === 'PartOf')
    return 'entity' in appData || 'classification' in appData

  if (type === 'Entity')
    return 'name' in appData && !('propertySet' in appData) && !('system' in appData) && !('value' in appData)

  return false
}

const isRequirementType = (reqData, type) => {
  if (type === 'Property')
    return 'propertySet' in reqData

  if (type === 'Classification')
    return 'system' in reqData

  if (type === 'Attribute')
    return 'name' in reqData && !('propertySet' in reqData)

  if (type === 'Material')
    return 'value' in reqData && !('name' in reqData) && !('system' in reqData) && !('propertySet' in reqData)

  if (type === 'Entity')
    return 'name' in reqData && !('propertySet' in reqData) && !('system' in reqData)

  if (type === 'PartOf')
    return 'entity' in reqData || 'classification' in reqData

  return false
}

const handleFileSubmit = async () => {
  if (!selectedFile.value) {
    error.value = "No file, Please select a file"
    return
  }

  resetState()
  isLoading.value = true

  try {
    const fileContent = await readFileAsText(selectedFile.value)
    const parsedContent = await parseIdsContent(fileContent)
    idsData.value = parsedContent
  }
  catch (e) {
    error.value = e.message
  }
  finally {
    isLoading.value = false
    viewMode.value = 'report'
  }
}

const enterEditMode = () => {
  populateEditFormData(idsData.value)
  viewMode.value = 'edit'
}

const populateEditFormData = (data) => {
  if (!data)
    return

  const plainData = JSON.parse(JSON.stringify(data))

  form.info = plainData.info
  form.specifications = plainData.specifications
}

const readFileAsText = (fileObject) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (event) => {
      resolve(event.target.result)
    }

    reader.onerror = (event) => {
      reject(new Error("Problem reading file: " + event.target.error))
    }

    reader.readAsText(fileObject)
  })
}

const handleEditFormSubmit = () => {
  validationMessage.value = null

  try {
    const info = new Info({ ...form.info })

    const specifications = form.specifications.map(specData => {
      const applicability = specData.applicability.map(appData => {
        if (isApplicabilityType(appData, 'PartOf')) {
          const nestedEntity = appData.entity ? new ApplicabilityEntity(appData.entity) : null
          return new ApplicabilityPartOf({ ...appData, entity: nestedEntity })
        }
        if (isApplicabilityType(appData, 'Property'))
          return new ApplicabilityProperty({ ...appData })

        if (isApplicabilityType(appData, 'Classification'))
          return new ApplicabilityClassification({ ...appData })

        if (isApplicabilityType(appData, 'Attribute'))
          return new ApplicabilityAttribute({ ...appData })

        if (isApplicabilityType(appData, 'Material'))
          return new ApplicabilityMaterial({ ...appData })

        return new ApplicabilityEntity({ ...appData })
      })

      const requirements = specData.requirements.map(reqData => {
        const payload = { ...reqData }
        if (payload.value && typeof payload.value === 'object' && payload.value !== null)
          payload.value = new Restriction({ ...payload.value })

        if (isRequirementType(reqData, 'Property'))
          return new RequirementProperty(payload)

        if (isRequirementType(reqData, 'Entity'))
          return new RequirementEntity(payload)

        if (isRequirementType(reqData, 'Attribute'))
          return new RequirementAttribute(payload)

        if (isRequirementType(reqData, 'Classification'))
          return new RequirementClassification(payload)

        if (isRequirementType(reqData, 'Material'))
          return new RequirementMaterial(payload)

        if (isRequirementType(reqData, 'PartOf')) {
          const nestedEntity = reqData.entity ? new ApplicabilityEntity(reqData.entity) : null
          return new RequirementPartOf({ ...reqData, entity: nestedEntity })
        }
        return new RequirementProperty(payload)
      })

      return new Specification({ ...specData, applicability, requirements })
    })

    const validatedIdsObject = new Ids({ info, specifications })

    idsData.value = validatedIdsObject

    downloadableContent.value = writeIdsToString(validatedIdsObject)
    validationStatus.value = 'success'
    validationMessage.value = "Your changes are valid and have been saved!"
  }
  catch (e) {
    validationStatus.value = 'error'

    if (e instanceof ModelValidationError)
      validationMessage.value = e.message
    else {
      validationMessage.value = "An unexpected error occurred during validation."
      console.error(e)
    }
  }
}

const downloadFile = () => {
  if (!downloadableContent.value)
    return

  const blob = new Blob([downloadableContent.value], { type: 'application/xml;charset=utf-8;' })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)

  link.setAttribute("href", url)
  link.setAttribute("download", "corrected_ids_file.ids")
  link.style.visibility = 'hidden'

  document.body.appendChild(link)

  link.click()

  document.body.removeChild(link)
}


const addApplicabilityComponent = (specIndex, type) => {
  let newComponent = {}

  if (type === 'Entity')
    newComponent = { name: 'Ifc...' }

  if (type === 'Property')
    newComponent = { propertySet: '', name: '', value: '' }

  if (type === 'Classification')
    newComponent = { system: '', value: '' }

  if (type === 'Attribute')
    newComponent = { name: '', value: '' }

  if (type === 'Material')
    newComponent = { value: '' }

  form.specifications[specIndex].applicability.push(newComponent)
}

const deleteApplicabilityComponent = (specIndex, appIndex) => {
  form.specifications[specIndex].applicability.splice(appIndex, 1)
}

const addRequirementComponent = (specIndex, type) => {
  let newComponent = {}

  if (type === 'Property')
    newComponent = { propertySet: '', name: '', value: null }

  if (type === 'Entity')
    newComponent = { name: 'Ifc...' }

  if (type === 'Attribute')
    newComponent = { name: '', value: '' }

  if (type === 'Classification')
    newComponent = { system: '', value: '' }

  if (type === 'Material')
    newComponent = { value: '' }

  form.specifications[specIndex].requirements.push(newComponent)
}

const deleteRequirementComponent = (specIndex, reqIndex) => {
  form.specifications[specIndex].requirements.splice(reqIndex, 1)
}

const resetState = () => {
  isLoading.value = false
  error.value = null
  validationMessage.value = null
  idsData.value = null
  viewMode.value = 'initial'
  form.info = {}
  form.specifications = []
}

const openRestrictionEditor = (restrictionObject) => {
  restrictionTarget = restrictionObject
  currentRestriction.value = restrictionObject
  isRestrictionEditorOpen.value = true
}

const closeRestrictionEditor = () => {
  isRestrictionEditorOpen.value = false
  currentRestriction.value = null
  restrictionTarget = null
}

const handleSaveRestriction = (editedRestriction) => {
  if (restrictionTarget)
    Object.assign(restrictionTarget, editedRestriction)

  closeRestrictionEditor()
}
</script>
