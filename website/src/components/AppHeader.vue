<!-- App Bar at the top -->
<template>
  <v-app-bar color="primary" prominent>
    <!-- <v-app-bar-nav-icon variant="text" @click.stop="drawer = !drawer"></v-app-bar-nav-icon> -->
    <v-toolbar-title>My Vuetify App</v-toolbar-title>
    <v-spacer></v-spacer>
    <!-- Dark mode toggle button -->
    <!-- <v-btn :icon="isDarkMode ? 'mdi-weather-night' : 'mdi-weather-sunny'" @click="toggleTheme"></v-btn> -->
    <v-btn icon="mdi-dots-vertical"></v-btn>
  </v-app-bar>
</template>
