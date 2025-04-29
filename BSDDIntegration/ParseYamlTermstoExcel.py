# -*- coding: utf-8 -*-
"""
Created on Thu Apr 24 18:26:29 2025

@author: sceag21
"""

import yaml
import json
import csv
import re
import os
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import PatternFill, Border, Side, Font, Alignment
from openpyxl.worksheet.datavalidation import DataValidation  # Added for dropdown

method_nodes = []
order_counter = 0

def sanitize_sheet_name(name):
    # Remove invalid characters: : \ / ? * [ ]
    name = re.sub(r'[:\\/?*\[\]]', '_', name)
    # Limit length to 31 characters
    return name[:31]

def natural_keys(text):
    return [int(chunk) if chunk.isdigit() else chunk for chunk in re.split(r'(\d+)', text)]

def extract_terms(node):
    terms = []
    lhs_terms = []  
    rhs_terms = []  
    is_type_context = False
    
    # Check for LHS terms (hasBSDDTarget)
    if 'hasBSDDTarget' in node:
        target = node['hasBSDDTarget']
        if isinstance(target, dict):
            term_candidate = target.get("$id", "")
            if term_candidate.startswith("terms:"):
                term = term_candidate.split(":", 1)[1]
                if term.lower() == "type":
                    is_type_context = True
                if term not in terms:
                    terms.append(term)
                    lhs_terms.append(term)
    
    # Check for RHS terms (hasBSDDValue)
    if 'hasBSDDValue' in node:
        value = node['hasBSDDValue']
        if isinstance(value, dict):
            term_candidate = value.get("$id", "")
            if term_candidate.startswith("terms:"):
                term = term_candidate.split(":", 1)[1]
                if term not in terms:
                    terms.append(term)
                if not is_type_context:
                    rhs_terms.append(term)
    
    return terms if terms else None, rhs_terms

def get_group(identifier):
    parts = identifier.split(".")
    if parts:
        return parts[0]
    return identifier

def extract_method_nodes(node, parent_id=None, grandparent_id=None, depth=0):
    global order_counter
    if isinstance(node, dict):
        current_id = node.get("$id", None)
        if "identifier" in node and isinstance(node["identifier"], str) and "_method" in node["identifier"]:
            terms, rhs_terms = extract_terms(node)
            if terms:
                method_nodes.append({
                    "identifier": node["identifier"],
                    "terms": terms,  
                    "rhs_terms": rhs_terms,  # These are now properly filtered
                    "depth": depth,
                    "order": order_counter,
                    "parent_id": parent_id,
                    "grandparent_id": grandparent_id,
                    "node_id": current_id  
                })
            order_counter += 1
        new_parent_id = current_id if current_id is not None else parent_id
        new_grandparent_id = parent_id
        for value in node.values():
            extract_method_nodes(value, parent_id=new_parent_id, grandparent_id=new_grandparent_id, depth=depth+1)
    elif isinstance(node, list):
        for item in node:
            extract_method_nodes(item, parent_id, grandparent_id, depth)

def create_template_worksheet(workbook):
    template = workbook.create_sheet(title="Template")
    
    # Set column widths
    template.column_dimensions['A'].width = 30
    template.column_dimensions['B'].width = 25
    template.column_dimensions['C'].width = 20
    template.column_dimensions['D'].width = 20
    template.column_dimensions['E'].width = 20
    template.column_dimensions['F'].width = 35
    
    # Define styles
    thin_side = Side(border_style="thin", color="000000")
    thin_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    yellow_fill = PatternFill(start_color="FFFF00", end_color="FFFF00", fill_type="solid")
    header_fill = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
    
    # Set up fields
    template["A1"] = "Object Name:"
    template["A2"] = "Ifc Entity:"
    template["A3"] = "Template ID:"
    template["A4"] = "Source:"
    
    template["B2"] = "IfcDoor"
    template["B3"] = "TE_10_40_85_01"
    
    # Apply Aptos Narrow font size 12 to all cells
    for row in range(1, 100):
        for col in range(1, 7):  # Columns A to F
            cell = template.cell(row=row, column=col)
            cell.font = Font(name="Aptos Narrow", size=12)
            cell.alignment = Alignment(horizontal='left', vertical='center')
    
    # Make cells A1 to A4 bold
    for row in range(1, 5):
        cell = template.cell(row=row, column=1)  
        cell.font = Font(name="Aptos Narrow", size=12, bold=True)
    
    # Highlight cells B1 and B4
    template["B1"].fill = yellow_fill
    template["B4"].fill = yellow_fill
    
    # Add borders to cells A1:B4
    for row in range(1, 5):
        for col in ['A', 'B']:
            cell = template[f"{col}{row}"]
            cell.border = thin_border
    
    # Column headers
    template["A5"] = "Property Name"
    template["B5"] = "Mapping Type"
    template["C5"] = "PropertySet Name"
    template["D5"] = "Property Name"
    template["E5"] = "Microservice Name"
    template["F5"] = "Document Origin"
    
    # Header row
    for col in ['A', 'B', 'C', 'D', 'E', 'F']:
        cell = template[f"{col}5"]
        cell.fill = header_fill
        cell.font = Font(name="Aptos Narrow", size=12, bold=True)
        cell.alignment = Alignment(horizontal='left', vertical='center')
        cell.border = thin_border
    
    # Highlight rows in columns A & F and add borders
    for row in range(6, 20):
        template[f"A{row}"].fill = yellow_fill
        template[f"F{row}"].fill = yellow_fill
        
        for col in range(1, 7):  # A to F
            cell = template.cell(row=row, column=col)
            cell.border = thin_border
    
    return template

def process_yaml_to_excel(yaml_file, output_file):
    global method_nodes, order_counter
    
    method_nodes = []
    order_counter = 0
    
    # Parse YAML file
    try:
        with open(yaml_file, "r", encoding="utf-8") as file:
            yaml_data = yaml.safe_load(file)
        extract_method_nodes(yaml_data)
    except Exception as e:
        print(f"Error parsing {yaml_file}: {str(e)}")
        return False
    
    node_by_id = {m["node_id"]: m for m in method_nodes if m.get("node_id") is not None}
    
    results = []
    for current in method_nodes:
        related = []
        if any(t.lower() == "type" for t in current["terms"]):
            pass
        else:
            parent_id = current.get("parent_id")
            found = None
            while parent_id and parent_id in node_by_id:
                candidate = node_by_id.get(parent_id)
                if any(t.lower() == "type" for t in candidate["terms"]):
                    found = candidate
                    break
                parent_id = candidate.get("parent_id")
            if not found:
                candidates = [
                    m for m in method_nodes 
                    if m["order"] < current["order"] and any(t.lower() == "type" for t in m["terms"])
                ]
                if candidates:
                    found = max(candidates, key=lambda x: x["order"])
            if not found:
                found = {
                    "terms": current["terms"].copy(), 
                    "identifier": current["identifier"]
                }
            filtered = [t for t in found["terms"] if t.lower() != "type"]
            if filtered:
                related.append({
                    "terms": filtered[0] if len(filtered) == 1 else filtered,
                    "identifier": found["identifier"]
                })
        results.append({
            "terms": [t for t in current["terms"] if t.lower() != "type"],
            "rhs_terms": current.get("rhs_terms", []),  
            "identifier": current["identifier"],
            "related_terms": related
        })
    
    rows = []
    for rec in results:
        for term in rec["terms"]:
            row = {
                "Terms": term,
                "Identifier": rec["identifier"],
                "IsRHS": term in rec.get("rhs_terms", [])  
            }
            if rec["related_terms"]:
                related_terms_str = "; ".join(str(r["terms"]) for r in rec["related_terms"])
                related_ids_str = "; ".join(r["identifier"] for r in rec["related_terms"])
            else:
                related_terms_str = ""
                related_ids_str = ""
            row["Related_Terms"] = related_terms_str
            row["Related_Identifiers"] = related_ids_str
            rows.append(row)
    
    # Group the data for Excel output
    groups = {}
    for rec in rows:
        terms_val = str(rec.get("Terms", "")).strip()
        if terms_val.lower() == "type":
            continue  
        related_val = str(rec.get("Related_Terms", "")).strip()
        
        if related_val == "" or pd.isna(rec.get("Related_Terms")):
            obj_name = terms_val if terms_val else "Unknown"
        else:
            obj_name = related_val
        
        if obj_name not in groups:
            groups[obj_name] = []
        groups[obj_name].append(rec)

    merged_groups = {}
    for obj_name, recs in groups.items():
        merged_dict = {}
        for rec in recs:
            terms_val = str(rec.get("Terms", "")).strip()
            ident = str(rec.get("Identifier", "")).strip()
            is_rhs = rec.get("IsRHS", False)  
            
            if terms_val.lower() == obj_name.lower() and not is_rhs:
                continue
                
            if terms_val != "":
                if terms_val not in merged_dict:
                    merged_dict[terms_val] = {
                        "identifiers": set(),
                        "is_rhs": is_rhs  
                    }
                merged_dict[terms_val]["identifiers"].add(ident)
        
        for t in merged_dict:
            sorted_idents = sorted(merged_dict[t]["identifiers"], key=natural_keys)
            merged_dict[t]["identifiers_str"] = ", ".join(sorted_idents)
        
        merged_groups[obj_name] = merged_dict
    
    # Create Excel
    wb = Workbook()
    
    # Remove the default sheet
    if "Sheet" in wb.sheetnames:
        default_sheet = wb["Sheet"]
        wb.remove(default_sheet)
    
    # Create template worksheet
    template_sheet = create_template_worksheet(wb)
    
    yellow_fill = PatternFill(start_color="FFFF00", end_color="FFFF00", fill_type="solid")
    grey_fill = PatternFill(start_color="D3D3D3", end_color="D3D3D3", fill_type="solid")
    thin_side = Side(border_style="thin", color="000000")
    thin_border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    
    # Create a sheet for object
    for obj_name, merged_dict in merged_groups.items():
        sheet_name = sanitize_sheet_name(obj_name)
        new_sheet = wb.copy_worksheet(template_sheet)
        new_sheet.title = sheet_name
        
        new_sheet["B1"] = obj_name
        
        # Filename (B4)
        filename = os.path.basename(yaml_file)
        new_sheet["B4"] = filename
        
        row_idx = 6
        for term_val, term_data in merged_dict.items():
            if term_val.strip() == "":
                continue
            
            new_sheet[f"A{row_idx}"] = term_val
            new_sheet[f"F{row_idx}"] = term_data["identifiers_str"]  
            
            # term is on the RHS
            if term_data.get("is_rhs", False):
                # MAPPING TYPE = "definition"
                new_sheet[f"B{row_idx}"] = "DEFINITION"
                
                # Grey out propertyset name & microservice name
                new_sheet[f"C{row_idx}"].fill = grey_fill  
                new_sheet[f"E{row_idx}"].fill = grey_fill  
            
            row_idx += 1

        # Dropdown for Mapping Type
        dv = DataValidation(type="list", formula1='"PROPERTY, MICROSERVICE, HUMAN, DEFINITION"', allow_blank=True)
        new_sheet.add_data_validation(dv)
        
        # Calculate the end_row for dropdown (upto row 19 or higher)
        end_row = max(19, row_idx - 1)
        
        # make dropdown to all rows from 6 to end_row
        dv_range = f"B6:B{end_row}"
        dv.add(dv_range)
        
        # Add highlighting to rows>19
        if row_idx > 20:  
            for r in range(20, row_idx):
                new_sheet[f"A{r}"].fill = yellow_fill
                new_sheet[f"F{r}"].fill = yellow_fill
                
                # Add borders to rows>19
                for col in range(1, 7):  # A to F
                    cell = new_sheet.cell(row=r, column=col)
                    cell.border = thin_border
        
    wb.remove(template_sheet)
    
    try:
        wb.save(output_file)
        return True
    except Exception as e:
        print(f"Error in saving {output_file}: {str(e)}")
        return False

def process_directory(directory=".", output_dir=None):
    if output_dir is None:
        output_dir = directory
    
    # Output directory
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
    
    # Find all YAML files
    yaml_files = [f for f in os.listdir(directory) 
                 if f.endswith('.yaml') and os.path.isfile(os.path.join(directory, f))]
    
    if not yaml_files:
        print(f"No YAML files found in directory.")
        return
    
    print(f"Found {len(yaml_files)} YAML file(s):")
    
    successful = 0
    failed = 0
    
    # Process each YAML file
    for yaml_file in yaml_files:
        yaml_path = os.path.join(directory, yaml_file)
        base_name = os.path.splitext(yaml_file)[0]
        excel_file = os.path.join(output_dir, f"{base_name}.xlsx")
        
        print(f"{yaml_file}")
        
        if process_yaml_to_excel(yaml_path, excel_file):
            successful += 1
        else:
            failed += 1
    
# Main code
if __name__ == "__main__":
    import os, sys

    input_dir = sys.argv[1] if len(sys.argv) > 1 else '.'

    if not os.path.isdir(input_dir):
        print(f"Error: '{input_dir}' is not a valid directory.")
        sys.exit(1)

    process_directory(input_dir)

    # List of Excel files
    created_files = [f for f in os.listdir(input_dir) if f.lower().endswith('.xlsx')]
    if created_files:
        print("\n Created Excel files:")
        for fname in created_files:
            print(f"  - {fname}")
    else:
        print("No Excel files were created.")
