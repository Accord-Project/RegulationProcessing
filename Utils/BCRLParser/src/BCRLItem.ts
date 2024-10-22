import {BCRLExpression,BCRLItem} from "./BCRLExpression";

export enum BCRLType {
	BOX,
	ITEM
}

export enum RASEType {
	REQUIREMENT,
	APPLICATION,
	SELECTION,
	EXCEPTION
}

export type BCRLItem = {
	type : BCRLType
	raseType: RASEType
	id: string
	subItems: Array<BCRLItem>
	expression: BCRLExpression
}

export function parseRASEType(inputs:Array<string>) {
	for (const input of inputs) {
		switch(input) {
	        case "RequirementStatement": return RASEType.REQUIREMENT;
	        case "ApplicationStatement": return RASEType.APPLICATION;
	        case "ExceptionStatement": return RASEType.SELECTION;
	        case "SelectionStatement": return RASEType.EXCEPTION;
	    }
	}
    return undefined;
}

export function raseTypeToString(input: RASEType) {
		switch(input) {
	        case RASEType.REQUIREMENT: return "REQUIREMENT";
	        case RASEType.APPLICATION: return "APPLICATION";
	        case RASEType.SELECTION: return "SELECTION";
	        case RASEType.EXCEPTION: return "EXCEPTION";
	    }
	
}