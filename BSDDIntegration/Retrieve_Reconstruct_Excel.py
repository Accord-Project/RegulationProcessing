# -*- coding: utf-8 -*-
"""
Created on Fri Apr 11 17:10:59 2025

@author: sceag21
"""

import os
import requests
import json
import re
import time
from urllib.parse import quote
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side

# API URLs
BASE_API_URL = "https://api.bsdd.buildingsmart.org/api"
DICTIONARY_URI = "https://identifier.buildingsmart.org/uri/accord/ACCORD/1.0"
ENCODED_DICTIONARY_URI = quote(DICTIONARY_URI, safe='')

# API endpoints
CLASSES_ENDPOINT = f"{BASE_API_URL}/Dictionary/v1/Classes?Uri={ENCODED_DICTIONARY_URI}&UseNestedClasses=true"
PROPERTIES_ENDPOINT = f"{BASE_API_URL}/Dictionary/v1/Properties?Uri={ENCODED_DICTIONARY_URI}&UseNestedClasses=true"
CLASS_PROPERTIES_ENDPOINT = f"{BASE_API_URL}/Class/Properties/v1?ClassUri="

# Output directory
OUTPUT_DIR = "Reconstructed_Excel"

def extract_data(url, retry_count=3, delay=1):
    for attempt in range(retry_count):
        try:
            print(f"Extracting data from: {url}")
            response = requests.get(url)
            response.raise_for_status()  # Raise an exception for HTTP errors
            data = response.json()
            return data
        except requests.exceptions.RequestException as e:
            print(f"Error Extracting data (attempt {attempt+1}/{retry_count}): {e}")
            if attempt < retry_count - 1:
                print(f"Retrying in {delay} seconds...")
                time.sleep(delay)
                delay *= 2  
            else:
                print(f"Failed to Extract data after {retry_count} attempts")
                raise

def create_excel_for_class(class_data, properties_map, class_properties):
    class_code = class_data.get("code", "")
    class_name = class_data.get("name", "")
    
    # Skip if class code or name is empty
    if not class_code or not class_name:
        print(f"Skipping class with empty code or name: {class_code}/{class_name}")
        return
    
    # Create a workbook
    wb = Workbook()
    ws = wb.active
    ws.title = class_name  
    
    # Set column widths
    ws.column_dimensions['A'].width = 30
    ws.column_dimensions['B'].width = 20
    ws.column_dimensions['C'].width = 20
    ws.column_dimensions['D'].width = 20
    ws.column_dimensions['E'].width = 30
    
    # Define styles
    highlight_fill = PatternFill(start_color='FFFF00', end_color='FFFF00', fill_type='solid')  # Yellow
    bold_font = Font(bold=True)
    thin_border = Side(border_style="thin", color="000000")
    border = Border(top=thin_border, left=thin_border, right=thin_border, bottom=thin_border)
    
    # Header 
    ws["B1"] = class_name
    ws["A1"] = "Object Name:"
    ws["A2"] = "Model Entity:"
    classification_code = class_data.get("referenceCode", "")
    ws["B3"] = classification_code
    ws["A3"] = "Classification Code:"
    class_uri = class_data.get("uri", "")
    ws["B4"] = class_uri
    ws["A4"] = "Origin Document Filename:"
    
    # Highlight B1 & B4
    ws["B1"].fill = highlight_fill
    ws["B4"].fill = highlight_fill
    
    # Border for A1 to B4
    for row in range(1, 4):
        for col in ['A', 'B']:
            ws[f"{col}{row}"].border = border
    
    # Bold header rows
    for row in range(1, 4):
        ws[f"A{row}"].font = bold_font
    
    # Header for table
    ws["A5"] = "Property Name"
    ws["B5"] = "Mapping Type"
    ws["C5"] = "PropertySet Name"
    ws["D5"] = "Microservice Name"
    ws["E5"] = "Document Origin"
    
    # Style table 
    for col in ["A", "B", "C", "D", "E"]:
        ws[f"{col}5"].font = bold_font
        ws[f"{col}5"].border = border
    
    # Extract properties
    properties_list = []
    if "properties" in class_properties:
        properties_list = class_properties["properties"]
    elif "classProperties" in class_properties:
        properties_list = class_properties["classProperties"]
    elif isinstance(class_properties, list):
        properties_list = class_properties
    
    if not properties_list:
        print(f"No properties found for class {class_name}")
    
    # Add properties
    row = 6
    
    for prop_data in properties_list:
        if not isinstance(prop_data, dict):
            continue
        
        # Get property code 
        property_code = prop_data.get("propertyCode", prop_data.get("code", ""))
        if not property_code:
            continue
        
        # Get property info
        property_info = properties_map.get(property_code, {})
        
        if not property_info:
            property_info = prop_data
        
        # Extract property values
        prop_name = property_info.get("name", "")
        property_set = prop_data.get("propertySetName", "")
        
        # Add property to spreadsheet
        ws[f"A{row}"] = prop_name
        ws[f"C{row}"] = property_set

        ws[f"A{row}"].fill = highlight_fill
        ws[f"E{row}"].fill = highlight_fill
        
        for col in ['A', 'B', 'C', 'D', 'E']:
            ws[f"{col}{row}"].border = border
        
        row += 1
    
    if row == 6:
        for col in ['A', 'B', 'C', 'D', 'E']:
            ws[f"{col}{row}"].border = border
    
    # Save the workbook
    safe_filename = re.sub(r'[\\/*?:"<>|]', "_", class_name) 
    file_path = os.path.join(OUTPUT_DIR, f"{safe_filename}.xlsx")
    wb.save(file_path)
    print(f"Created spreadsheet for {class_name}: {file_path}")
    return True

def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    
    print("Extracting classes...")
    classes_response = extract_data(CLASSES_ENDPOINT)
    
    classes_data = []
    if "classes" in classes_response:
        classes_data = classes_response["classes"]
    
    if not classes_data:
        print("No classes found in the API response. Exiting.")
        return
    
    print(f"Found {len(classes_data)} classes")
    
    print("Extracting properties...")
    properties_response = extract_data(PROPERTIES_ENDPOINT)
    
    # Extract properties from the response
    properties_data = []
    if "properties" in properties_response:
        properties_data = properties_response["properties"]
    
    if not properties_data:
        print("No properties found in the API response. Exiting.")
        return
    
    print(f"Found {len(properties_data)} properties")
    
    properties_map = {}
    for prop in properties_data:
        if isinstance(prop, dict):
            property_code = prop.get("code", prop.get("propertyCode", ""))
            if property_code:
                properties_map[property_code] = prop
    
    print(f"Created property lookup map with {len(properties_map)} entries")
    
    processed_count = 0
    for i, class_data in enumerate(classes_data):
        class_code = class_data.get("code", "")
        class_name = class_data.get("name", "")
        
        if not class_code:
            print(f"Skipping class {i+1} with no code field")
            continue
        
        print(f"Processing class {i+1}/{len(classes_data)}: {class_name}")
        
        # Get the class URI 
        class_uri = class_data.get("uri", "")
        if not class_uri:
            class_uri = f"{DICTIONARY_URI}/class/{class_code}"
        
        encoded_class_uri = quote(class_uri, safe='')
        class_properties_url = f"{CLASS_PROPERTIES_ENDPOINT}{encoded_class_uri}"
        
        try:
            class_properties_response = extract_data(class_properties_url)
            
            # Create Excel file 
            success = create_excel_for_class(class_data, properties_map, class_properties_response)
            if success:
                processed_count += 1
            
            time.sleep(0.2)
            
        except Exception as e:
            print(f"Error processing class {class_name}: {e}")
            import traceback
            traceback.print_exc()
    
    print(f"Completed. {processed_count} spreadsheets have been created in '{OUTPUT_DIR}' directory.")

if __name__ == "__main__":
    main()