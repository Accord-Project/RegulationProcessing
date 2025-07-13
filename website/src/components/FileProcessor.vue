<template>
  <v-container>
    <v-row justify="center">
      <v-col cols="12" md="10" lg="8">

        <!-- Main Card for the UI -->
        <v-card elevation="2">
          <v-card-title class="text-h4 pa-5 bg-primary">
            Add File
          </v-card-title>
          <v-card-subtitle class="pa-4 text-body-1">
            submit a file to be processed
          </v-card-subtitle>

          <v-divider></v-divider>

          <!-- File Input Form -->
          <v-card-text class="pa-5">
            <v-form @submit.prevent="analyzeImage">
              <v-file-input v-model="selectedFile" label="Select an image" variant="outlined" accept="image/*"
                prepend-icon="mdi-floppy" show-size :rules="[rules.required]" @change="handleFileSelect"></v-file-input>

              <v-btn :disabled="!selectedFile || loading" :loading="loading" type="submit" color="primary"
                variant="flat" block size="large" class="mt-4">
                Analyze File
              </v-btn>
            </v-form>
          </v-card-text>
        </v-card>

        <!-- Results Area -->
        <v-row class="mt-6">
          <!-- Image Preview Column -->
          <v-col v-if="imageDataUrl" cols="12" md="5">
            <v-card elevation="2">
              <v-card-title>Your File</v-card-title>
              <v-img :src="imageDataUrl" height="300" contain></v-img>
            </v-card>
          </v-col>

          <!-- Gemini Description Column -->
          <v-col v-if="description || loading" cols="12" md="7">
            <v-card elevation="2" :loading="loading">
              <v-card-title>Gemini's Analysis</v-card-title>
              <v-card-text class="text-body-1" style="min-height: 280px;">
                <template v-if="loading">
                  <v-skeleton-loader type="paragraph@4"></v-skeleton-loader>
                </template>
                <template v-else>
                  {{ description }}
                </template>
              </v-card-text>
            </v-card>
          </v-col>
        </v-row>

      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
import { ref } from 'vue';

// --- Reactive State ---
const selectedFile = ref(null);    // Holds the file object from the input
const imageDataUrl = ref(null);    // Holds the Base64 string for the image preview
const base64ImageData = ref(null); // Holds the pure Base64 data for the API
const description = ref('');       // Holds the description from Gemini
const loading = ref(false);        // Controls the loading state/spinner

// --- Form Validation Rules ---
const rules = {
  required: value => !!value || 'An image file is required.',
}

// --- Methods ---

/**
 * Handles the file selection event.
 * Reads the file as a Data URL to generate a preview and a Base64 string for the API.
 */
const handleFileSelect = () => {
  const file = selectedFile.value?.[0];
  if (!file) {
    imageDataUrl.value = null;
    base64ImageData.value = null;
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    // The full Data URL (e.g., "data:image/jpeg;base64,...") for the preview
    imageDataUrl.value = e.target.result;
    // Extract just the Base64 part for the API call
    base64ImageData.value = e.target.result.split(',')[1];
  };
  reader.readAsDataURL(file);
};

/**
 * Sends the image data to the Gemini API for analysis.
 */
const analyzeImage = async () => {
  if (!base64ImageData.value) return;

  loading.value = true;
  description.value = '';

  const payload = {
    contents: [
      {
        parts: [
          { text: "Describe this image in detail." },
          {
            inlineData: {
              mimeType: "image/jpeg", // Assuming jpeg, but could be dynamic
              data: base64ImageData.value
            }
          }
        ]
      }
    ]
  };

  const apiKey = ""; // Canvas provides this automatically
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    const result = await response.json();

    if (result.candidates && result.candidates[0]?.content?.parts[0]?.text) {
      description.value = result.candidates[0].content.parts[0].text;
    } else {
      description.value = "Sorry, I couldn't analyze this image.";
    }

  } catch (error) {
    console.error("Error calling Gemini API:", error);
    description.value = "An error occurred while contacting the AI. Please try again.";
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
/* Scoped styles only apply to this component */
.v-card-title {
  font-weight: 500;
}
</style>
