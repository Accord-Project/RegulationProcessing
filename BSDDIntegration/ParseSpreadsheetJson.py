
# -*- coding: utf-8 -*-
"""
Created on Wed Apr  9 10:13:28 2025

@author: sceag21
"""


import os
import glob
import json
import re
import uuid
from openpyxl import load_workbook

def truncate_str(s, limit=50):
    s = str(s)
    return s if len(s) <= limit else s[:limit]

def merge_document_references(refs):

    if not refs:
        return ""
    
    unique_refs = []
    for ref in refs:
        if ref not in unique_refs:
            unique_refs.append(ref)
    
    merged_str = ", ".join(unique_refs)
    
    # Truncate
    if len(merged_str) > 50:
        return merged_str[:50]
    return merged_str

def process_workbook(excel_file, uuid_map):

    wb = load_workbook(excel_file, data_only=True)
    Classes = []  
    global_properties = {}
    
    for sheet in wb.sheetnames:
        ws = wb[sheet]
        object_name = ws["B1"].value or ""
        model_entity = ws["B2"].value or ""
        class_code = ws["B3"].value or ""
        origin_doc = ws["B4"].value or ""
        if origin_doc is None:
            origin_doc = ""
        else:
            origin_doc = str(origin_doc).strip()
        
        if not object_name:
            continue
        
        Class_Relations = []
        if class_code and str(class_code).strip():
            base_uri = "https://identifier.buildingsmart.org/uri/nbs/uniclass2015/1/class/"
            Class_Relations.append({
                "RelatedClassUri": base_uri + str(class_code).strip(),
                "RelationType": "HasReference"
            })
        
        # Classification object
        class_obj = {
            "Code": str(object_name).strip(),
            "Name": str(object_name).strip(),
            "CreatorLanguageIsoCode": "EN",
            "ClassRelations": Class_Relations,
            "ClassType": "Class",
            "RelatedIfcEntityNamesList": [str(model_entity).strip()] if model_entity and str(model_entity).strip() != "" else [],
            "DocumentReference": truncate_str(origin_doc, 50),
            "ClassProperties": []  
        }
        
        max_row = ws.max_row
        class_props = {}
        
        for row in range(6, max_row+1):
            prop_text = ws.cell(row=row, column=1).value
            if not prop_text:
                continue
            prop_text = str(prop_text).strip()

            if prop_text.lower() == str(object_name).strip().lower():
                continue

            if prop_text not in uuid_map:
                uuid_map[prop_text] = str(uuid.uuid4())
            generated_uuid = uuid_map[prop_text]
            
            method = ws.cell(row=row, column=2).value
            method = str(method).strip() if method is not None else ""
            prop_set = ws.cell(row=row, column=3).value
            prop_set = str(prop_set).strip() if prop_set is not None else ""
            definition = ws.cell(row=row, column=5).value
            definition = str(definition).strip() if definition is not None else ""
            doc_ref = ws.cell(row=row, column=6).value
            doc_ref = str(doc_ref).strip() if doc_ref is not None else ""
            doc_ref = truncate_str(doc_ref, 50)
            
            # ClassProperty 
            cp = {
                "PropertyCode": generated_uuid,  
                "PropertySet": prop_set
            }
            
            if prop_text not in class_props:
                class_props[prop_text] = cp
            
            # global property
            gp = {
                "Code": generated_uuid,  
                "Name": prop_text,
                "MethodOfMeasurement": method,
                "Definition": definition,
                "DocumentReference": doc_ref
            }
            
            if generated_uuid in global_properties:

                existing = global_properties[generated_uuid]
                existing_doc = existing.get("DocumentReference", "")
                new_doc = gp.get("DocumentReference", "")
                existing_docs = [d.strip() for d in existing_doc.split(",")] if existing_doc else []
                new_docs = [d.strip() for d in new_doc.split(",")] if new_doc else []
                merged_docs = existing_docs + new_docs

                existing["DocumentReference"] = merge_document_references(merged_docs)
            else:
                global_properties[generated_uuid] = gp
        
        class_obj["ClassProperties"] = list(class_props.values())
        Classes.append(class_obj)
    
    return Classes, list(global_properties.values())

def convert_folder_to_bdss_json(input_dir, output_json):
    excel_files = glob.glob(os.path.join(input_dir, "*.xlsx"))
    all_Classes = []
    all_properties = {}
    global_uuid_map = {}  
    
    for file in excel_files:
        Classes, properties = process_workbook(file, global_uuid_map)
        # Merge classes
        for cls in Classes:
            key = cls["Code"]
            found = next((c for c in all_Classes if c["Code"] == key), None)
            if found:

                existing = {cp["PropertyCode"]: cp for cp in found["ClassProperties"]}
                for cp in cls["ClassProperties"]:
                    if cp["PropertyCode"] not in existing:
                        existing[cp["PropertyCode"]] = cp
                found["ClassProperties"] = list(existing.values())

                existing_doc = found.get("DocumentReference", "")
                new_doc = cls.get("DocumentReference", "")
                existing_docs = [d.strip() for d in existing_doc.split(",")] if existing_doc else []
                new_docs = [d.strip() for d in new_doc.split(",")] if new_doc else []
                merged_docs = existing_docs + new_docs
                found["DocumentReference"] = merge_document_references(merged_docs)
            else:
                all_Classes.append(cls)

        for prop in properties:
            code = prop.get("Code")  
            if code:
                if code in all_properties:
                    existing_doc = all_properties[code].get("DocumentReference", "")
                    new_doc = prop.get("DocumentReference", "")
                    existing_docs = [d.strip() for d in existing_doc.split(",")] if existing_doc else []
                    new_docs = [d.strip() for d in new_doc.split(",")] if new_doc else []
                    merged_docs = existing_docs + new_docs
                    all_properties[code]["DocumentReference"] = merge_document_references(merged_docs)
                else:
                    if "PropertyCode" in prop:
                        prop.pop("PropertyCode")
                    all_properties[code] = prop
    
    bdss_dict = {
        "OrganizationCode": "ACCORD",
        "ModelVersion": "2.0",
        "DictionaryCode": "ACCORD",
        "DictionaryVersion": "1.0",
        "DictionaryName": "ACCORD",
        "Status": "Preview",
        "UseOwnUri": False,
        "LanguageIsoCode": "EN",
        "License": "GPLV3",
        "Classes": all_Classes,
        "Properties": list(all_properties.values())
    }
    
    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(bdss_dict, f, indent=4)
    
    print(f"Combined BSDD JSON file created: {output_json}")

# Example usage:
if __name__ == "__main__":
    # Get the directory 
    script_dir = os.path.dirname(os.path.abspath(__file__))
    
    # Use script directory 
    input_dir = script_dir
    output_json = os.path.join(script_dir, "bsdd.json")
    
    print(f"Looking for Excel files in: {input_dir}")
    convert_folder_to_bdss_json(input_dir, output_json)