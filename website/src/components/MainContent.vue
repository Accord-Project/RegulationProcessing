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
            <v-form @submit.prevent="processFile">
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

        <div v-if="idsData" class="mt-6">
          <v-card elevation="2">
            <v-card-title class="bg-grey-lighten-3">
              Processing Results
            </v-card-title>
            <v-card-text class="pa-5">
              <!-- IDS Info Section -->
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
                <p v-if="spec.ifcVersion" class="text-caption text-medium-emphasis">IFC Version(s): {{
                  Array.isArray(spec.ifcVersion) ? spec.ifcVersion.join(', ') : spec.ifcVersion }}</p>

                <!-- Applicability Details -->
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
  import { parseIdsContent } from '@/services/ids-parser';

  // State
  const selectedFile = ref(null)
  const isLoading = ref(false)
  const error = ref(null)
  const idsData = ref(null)

  // Rules
  // TODO: This needs to be updated
  const rules = {
    required: value => !!value || 'An image file is required.',
  }

  // handlers

  // Checks if a file has been select
  // TODO: this could be more robust we need to throw errors if the file isn't compatible
  //
  const processFile = async () => {
    console.log("Start process File!!!!!")
    if (!selectedFile.value) {
      error.value = "No file, Please select a file"
      return
    }

    // set state values
    isLoading.value = true
    error.value = null
    idsData.value = null

    try {
      console.log("Trying to process file")

      const fileContent = await readFileAsText(selectedFile.value)

      const parsedContent = await parseIdsContent(fileContent)

      idsData.value = parsedContent

      // TODO:
      //  1. Read the file
      //  2. Pass the content to the ids-parser
      //  3. store the result
      //
    }
    catch (e) {
      // Update error.value if something goes wrong
      error.value = e.message
      // Currently just output to the console
      console.error("Something went wrong: ", e.message)
    }
    finally {
      isLoading.value = false
    }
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
</script>
