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

        <v-card v-if="viewMode === 'edit'" class="mt-6" elevation="2">
          <v-form @submit.prevent="handleEditFormSubmit">
            <v-card-title class="text-h5 pa-5 bg-secondary">
              Edit & Validate IDS Content
            </v-card-title>
            <v-card-text class="pa-5">
              <!-- Info Block -->
              <p class="text-h6 mb-2">1. Document Info</p>
              <v-text-field v-model="form.info.title" label="Document Title" variant="outlined" density="compact"
                :rules="[rules.notEmpty]"></v-text-field>
              <v-text-field v-model="form.info.author" label="Author" variant="outlined"
                density="compact"></v-text-field>
              <v-divider class="my-6"></v-divider>

              <!-- Specifications Loop -->
              <div v-for="(spec, index) in form.specifications" :key="index" class="mb-6 pa-4 border rounded">
                <p class="text-h6 mb-2">Specification {{ index + 1 }}</p>
                <v-text-field v-model="spec.name" label="Specification Name" variant="outlined" density="compact"
                  :rules="[rules.notEmpty]"></v-text-field>
                <v-select v-model="spec.ifcVersion" :items="ifcVersionOptions" label="IFC Version" variant="outlined"
                  density="compact"></v-select>
                <v-divider class="my-4"></v-divider>

                <!-- CHANGED: This section now properly loops through ALL applicability components -->
                <p class="text-subtitle-1 font-weight-bold">Applies To (Applicability)</p>
                <div v-for="(app, appIndex) in spec.applicability" :key="`app-${appIndex}`"
                  class="mb-3 pa-2 border-l-4 border-blue-darken-1">
                  <!-- This block renders a simple Entity component -->
                  <div v-if="!app.entity && !app.classification">
                    <p class="text-caption">Entity</p>
                    <v-text-field v-model="app.name" label="IFC Entity Name" variant="outlined" density="compact"
                      :rules="[rules.notEmpty]"></v-text-field>
                  </div>
                  <!-- NEW: This block renders a nested PartOf component -->
                  <div v-else>
                    <p class="text-caption">Part Of</p>
                    <div class="ml-4">
                      <p class="text-caption">Entity within PartOf</p>
                      <v-text-field v-if="app.entity" v-model="app.entity.name" label="Parent Entity Name"
                        variant="outlined" density="compact" :rules="[rules.notEmpty]"></v-text-field>
                      <!-- Add a similar block for v-if="app.classification" if needed -->
                    </div>
                  </div>
                </div>

                <v-divider class="my-4"></v-divider>
                <p class="text-subtitle-1 font-weight-bold">Requirements</p>
                <!-- This section is still simplified to the first requirement -->
                <div v-if="spec.requirements[0]">
                  <v-text-field v-model="spec.requirements[0].propertySet" label="Property Set" variant="outlined"
                    density="compact" :rules="[rules.notEmpty]"></v-text-field>
                  <v-text-field v-model="spec.requirements[0].name" label="Property Name" variant="outlined"
                    density="compact" :rules="[rules.notEmpty]"></v-text-field>
                  <div v-if="typeof spec.requirements[0].value === 'object' && spec.requirements[0].value !== null">
                    <p class="text-caption">This requirement has a complex restriction.</p>
                  </div>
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

        <!-- <v-card v-if="viewMode === 'edit'" class="mt-6" elevation="2"> -->
        <!--   <v-form @submit.prevent="handleEditFormSubmit"> -->
        <!--     <v-card-title class="text-h5 pa-5 bg-secondary"> -->
        <!--       Edit & Validate IDS Content -->
        <!--     </v-card-title> -->
        <!--     <v-card-text class="pa-5"> -->
        <!-- Section 1: Info Block -->
        <!--       <p class="text-h6 mb-2">1. Document Info</p> -->
        <!--       <v-text-field v-model="form.info.title" label="Document Title" variant="outlined" density="compact" -->
        <!--         :rules="[rules.notEmpty]"></v-text-field> -->
        <!--       <v-text-field v-model="form.info.author" label="Author" variant="outlined" -->
        <!--         density="compact"></v-text-field> -->
        <!---->
        <!--       <v-divider class="my-6"></v-divider> -->
        <!---->
        <!-- Loop through each specification to create an editor -->
        <!--       <div v-for="(spec, index) in form.specifications" :key="index" class="mb-6 pa-4 border rounded"> -->
        <!--         <p class="text-h6 mb-2">Specification {{ index + 1 }}</p> -->
        <!--         <v-text-field v-model="spec.name" label="Specification Name" variant="outlined" density="compact" -->
        <!--           :rules="[rules.notEmpty]"></v-text-field> -->
        <!--         <v-select v-model="spec.ifcVersion" :items="ifcVersionOptions" label="IFC Version" variant="outlined" -->
        <!--           density="compact"></v-select> -->
        <!--         <v-divider class="my-4"></v-divider> -->
        <!--         <p class="text-subtitle-1 font-weight-bold">Applies To (Applicability)</p> -->
        <!--         <v-text-field v-if="spec.applicability[0]" v-model="spec.applicability[0].name" label="IFC Entity Name" -->
        <!--           variant="outlined" density="compact" :rules="[rules.notEmpty]"></v-text-field> -->
        <!--         <v-divider class="my-4"></v-divider> -->
        <!--         <p class="text-subtitle-1 font-weight-bold">Requirements</p> -->
        <!--         <div v-if="spec.requirements[0]"> -->
        <!--           <v-text-field v-model="spec.requirements[0].propertySet" label="Property Set" variant="outlined" -->
        <!--             density="compact" :rules="[rules.notEmpty]"></v-text-field> -->
        <!--           <v-text-field v-model="spec.requirements[0].name" label="Property Name" variant="outlined" -->
        <!--             density="compact" :rules="[rules.notEmpty]"></v-text-field> -->
        <!--           <v-text-field v-if="typeof spec.requirements[0].value === 'string'" -->
        <!--             v-model="spec.requirements[0].value" label="Required Value" variant="outlined" -->
        <!--             density="compact"></v-text-field> -->
        <!--         </div> -->
        <!--       </div> -->
        <!--     </v-card-text> -->
        <!---->
        <!--     <v-divider></v-divider> -->
        <!---->
        <!--     <v-card-actions class="pa-5"> -->
        <!--       <v-btn type="submit" color="secondary" variant="flat" block size="large"> -->
        <!--         <v-icon left>mdi-check-circle-outline</v-icon> -->
        <!--         Re-Validate Changes -->
        <!--       </v-btn> -->
        <!--     </v-card-actions> -->
        <!--   </v-form> -->
        <!-- </v-card> -->

        <v-alert v-if="validationMessage" :type="validationStatus" class="mt-4" prominent border="start" closable
          @click:close="validationMessage = null">
          <h3 class="text-h6">{{ validationStatus === 'success' ? 'Validation Successful!' : 'Validation Error' }}</h3>
          {{ validationMessage }}
          <!-- NEW: Add Download Button on Success -->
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
                    {{ app.constructor.name.replace('Applicability', '') }}: {{ app.name }} {{ app.value ? `=
                    ${app.value}` : '' }}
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
  ApplicabilityEntity,
  RequirementProperty,
  ModelValidationError,
  Enums,
  Restriction
} from '@/models/ids-models.js'
import { writeIdsToString } from '@/services/ids-writer'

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

// Rules
const rules = {
  required: value => (value && value.length > 0) || 'An IDS file is required.',
  notEmpty: value => !!value || 'This field cannot be empty.'
}

// handlers

// Checks if a file has been select
// TODO: this could be more robust we need to throw errors if the file isn't compatible
//
const handleFileSubmit = async () => {
  console.log("Handle file submit start", selectedFile)

  if (!selectedFile.value) {
    error.value = "No file, Please select a file"
    return
  }

  resetState();
  isLoading.value = true;

  try {
    console.log("Trying to process file")

    const fileContent = await readFileAsText(selectedFile.value)
    const parsedContent = await parseIdsContent(fileContent)
    idsData.value = parsedContent
  }
  catch (e) {
    // Update error.value if something goes wrong
    error.value = e.message
    // Currently just output to the console
    console.error("Something went wrong: ", e.message)
  }
  finally {
    isLoading.value = false
    viewMode.value = 'report'
  }
}

const enterEditMode = () => {
  console.log("Ender Edit Mode")
  populateEditFormData(idsData.value);
  viewMode.value = 'edit'; // Switch to the editor view
}

const populateEditFormData = (data) => {
  console.log("Populate edit form data", data)

  if (!data)
    return

  // Convert the data into JSON
  const plainData = JSON.parse(JSON.stringify(data))

  console.log("test 1: ", plainData.info)
  console.log("test 2: ", plainData.specifications)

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

  console.log("Edit form submit handler")

  validationMessage.value = null

  try {
    const info = new Info({ ...form.info })

    const specifications = form.specifications.map(specData => {
      // const applicability = specData.applicability.map(app => new ApplicabilityEntity({ ...app }))

      const applicability = specData.applicability.map(appData => {
        // We check for the presence of 'entity' or 'classification' properties to identify a PartOf object
        if (appData.entity || appData.classification) {
          // Re-create the nested entity before creating the partOf
          const nestedEntity = appData.entity ? new ApplicabilityEntity(appData.entity) : null;
          // Add similar logic for nested classification if needed
          return new ApplicabilityPartOf({ ...appData, entity: nestedEntity });
        }
        if (appData.propertySet) return new ApplicabilityProperty({ ...appData });
        // Default to ApplicabilityEntity if no other unique properties are found
        return new ApplicabilityEntity({ ...appData });
      });

      // const requirements = specData.requirements.map(req => new RequirementProperty({ ...req }))
      const requirements = specData.requirements.map(reqData => {
        const requirementPayload = { ...reqData }

        if (requirementPayload.value && typeof requirementPayload.value === 'object' && requirementPayload.value !== null) {
          requirementPayload.value = new Restriction({ ...requirementPayload.value })
        }

        return new RequirementProperty(requirementPayload)
      })
      return new Specification({ ...specData, applicability, requirements })
    })

    const validatedIdsObject = new Ids({ info, specifications })

    idsData.value = validatedIdsObject

    downloadableContent.value = writeIdsToString(validatedIdsObject)

    validationStatus.value = 'success'
    validationMessage.value = "Your changes are valid and have been saved!"

    console.log("Validation: ", validationMessage, validationStatus)
  }
  catch (e) {
    console.log("Error: ", e.message)
    validationStatus.value = 'error'
    if (e instanceof ModelValidationError) {
      console.log("Part 1")
      validationMessage.value = e.message
      error.value = e.message
    }
    else {
      console.log("part 2")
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

const resetState = () => {
  isLoading.value = false
  error.value = null
  validationMessage.value = null
  idsData.value = null
  viewMode.value = 'initial'
  form.info = {}
  form.specifications = []
}
</script>
