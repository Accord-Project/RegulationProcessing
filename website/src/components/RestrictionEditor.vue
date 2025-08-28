<template>
  <v-dialog :model-value="isOpen" @update:model-value="$emit('close')" persistent max-width="600px">
    <v-card>
      <v-card-title class="bg-blue-darken-1">
        <span class="text-h5">Edit Restriction</span>
      </v-card-title>
      <v-card-text class="pt-4">
        <v-container>
          <v-row>
            <v-col cols="12">
              <v-text-field v-model="editableRestriction.baseType" label="Base Type (e.g., xs:string)"
                variant="outlined" density="compact" disabled></v-text-field>
            </v-col>

            <v-col cols="12">
              <v-text-field v-model="editableRestriction.pattern" label="Pattern (Regular Expression)"
                variant="outlined" density="compact"></v-text-field>
            </v-col>

            <v-divider class="my-4"></v-divider>

            <v-col cols="12">
              <div class="d-flex justify-space-between align-center mb-2">
                <p class="text-subtitle-1">Enumeration (Allowed Values)</p>
                <v-btn @click="addEnumerationValue" size="small" color="primary" variant="tonal">Add Value</v-btn>
              </div>
              <div v-if="!editableRestriction.enumeration || editableRestriction.enumeration.length === 0"
                class="text-center text-grey my-4">
                No enumeration values.
              </div>
              <div v-for="(value, index) in editableRestriction.enumeration" :key="index"
                class="d-flex align-center mb-2">
                <v-text-field v-model="editableRestriction.enumeration[index]" :label="`Value ${index + 1}`"
                  variant="outlined" density="compact" hide-details></v-text-field>
                <v-btn @click="removeEnumerationValue(index)" icon="mdi-delete" variant="text" color="red"
                  size="small"></v-btn>
              </div>
            </v-col>
          </v-row>
        </v-container>
      </v-card-text>
      <v-card-actions>
        <v-spacer></v-spacer>
        <v-btn color="blue-darken-1" variant="text" @click="$emit('close')">
          Cancel
        </v-btn>
        <v-btn color="blue-darken-1" variant="flat" @click="save">
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, watch, defineProps, defineEmits } from 'vue';

const props = defineProps({
  isOpen: Boolean,
  restriction: Object,
});

const emit = defineEmits(['close', 'save']);

const editableRestriction = ref({});

// When the dialog opens or the restriction prop changes, create a local, editable copy.
watch(() => props.restriction, (newVal) => {
  if (newVal) {
    // Use JSON methods for a deep copy to avoid modifying the original object directly
    editableRestriction.value = JSON.parse(JSON.stringify(newVal));
    // Ensure enumeration is always an array for editing
    if (!editableRestriction.value.enumeration) {
      editableRestriction.value.enumeration = [];
    }
  }
}, { immediate: true, deep: true });

const addEnumerationValue = () => {
  if (!editableRestriction.value.enumeration) {
    editableRestriction.value.enumeration = [];
  }
  editableRestriction.value.enumeration.push(''); // Add a new empty string to the list
};

const removeEnumerationValue = (index) => {
  editableRestriction.value.enumeration.splice(index, 1);
};

const save = () => {
  emit('save', editableRestriction.value);
  emit('close');
};
</script>
