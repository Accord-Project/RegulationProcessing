<template>
  <v-dialog :model-value="isOpen" @update:model-value="$emit('close')" persistent max-width="600px">
    <v-card>
      <v-card-title class="bg-indigo">
        <span class="text-h5">Edit Complex Restriction</span>
      </v-card-title>
      <v-card-text class="pa-5">
        <p class="text-body-1 mb-4">Modify the pattern or the list of allowed values for this requirement.</p>
        <v-text-field v-model="editableRestriction.baseType" label="Base Type (e.g., xs:string)" variant="outlined"
          density="compact" disabled></v-text-field>

        <v-text-field v-model="editableRestriction.pattern" label="Pattern (Regular Expression)" variant="outlined"
          density="compact" clearable></v-text-field>

        <v-divider class="my-4"></v-divider>

        <div>
          <p class="text-subtitle-1 font-weight-bold">Enumeration (Allowed Values)</p>
          <div v-if="!editableRestriction.enumeration || editableRestriction.enumeration.length === 0"
            class="text-center text-grey my-2">
            No specific values listed.
          </div>
          <div v-for="(value, index) in editableRestriction.enumeration" :key="index" class="d-flex align-center mb-2">
            <v-text-field v-model="editableRestriction.enumeration[index]" :label="`Value ${index + 1}`"
              variant="outlined" density="compact" hide-details></v-text-field>
            <v-btn @click="removeEnumValue(index)" icon="mdi-delete" variant="text" color="red" size="small"></v-btn>
          </div>
          <v-btn @click="addEnumValue" color="indigo" variant="tonal" size="small" class="mt-2">Add Value</v-btn>
        </div>
      </v-card-text>
      <v-card-actions class="pa-4">
        <v-spacer></v-spacer>
        <v-btn color="grey" variant="text" @click="$emit('close')">Cancel</v-btn>
        <v-btn color="indigo" variant="flat" @click="saveChanges">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>

import { ref, watch } from 'vue'

const props = defineProps({
  isOpen: Boolean,
  restriction: Object
})

const emit = defineEmits(['close', 'save'])

const editableRestriction = ref({})

watch(() => props.restriction, (newVal) => {
  if (newVal) {
    editableRestriction.value = JSON.parse(JSON.stringify(newVal))
    if (!editableRestriction.value.enumeration)
      editableRestriction.value.enumeration = []
  }
}, { immediate: true, deep: true })

const addEnumValue = () => {
  if (!editableRestriction.value.enumeration)
    editableRestriction.value.enumeration = []

  editableRestriction.value.enumeration.push('')
}

const removeEnumValue = (index) => {
  editableRestriction.value.enumeration.splice(index, 1)
}

const saveChanges = () => {
  emit('save', editableRestriction.value)
  emit('close')
}
</script>
