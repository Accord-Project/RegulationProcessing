export { Operator } from "./Operator"
export { operatorToString } from "./Operator"
export { stringToOperator } from "./Operator"
export {BCRLType, RASEType,raseTypeToString} from "./BCRLItem"

import { bcrlStringToOperator } from "./Operator"
import {BCRLType, RASEType,parseRASEType} from "./BCRLItem"


export async function parseBCRL(url: string) : Array<BCRLItem> {
	const response = await fetch(url, { method: "GET", headers: { "Content-Type": "application/json" }});
	const body = await response.json();
	console.log("Fetched:"+url);
	let results : Array<BCRLItem> = [];
	for (let part of body.hasPart)  results = results.concat(parsePart(part));
	return results;
}

function parsePart(part:object) {
	let results : Array<BCRLItem> = [];
	const types = part["$type"];
	if (isRase(types)) {
		let type :BCRLType;
		if (part.isOperationalizedBy == undefined) type=BCRLType.BOX;
		else type = BCRLType.ITEM;

		let bcrl : BCRLItem = {
			type: type,
			raseType: parseRASEType(types),
			id: part.identifier,
			subItems: []
		};

		if (part.isOperationalizedBy != undefined) bcrl.expression = parseBCRLExpression(part.isOperationalizedBy)

		if (part.hasPart != undefined) {
			let innerResults : Array<BCRLItem> = [];
			for (const innerPart of part.hasPart)  innerResults = innerResults.concat(parsePart(innerPart));
			bcrl.subItems = innerResults;
		}
		if (part.hasInlinePart != undefined) {
			let innerResults : Array<BCRLItem> = [];
			for (const inlinePart of part.hasInlinePart)  innerResults = innerResults.concat(parsePart(inlinePart));
			bcrl.subItems = bcrl.subItems.concat(innerResults);
		}
		results.push(bcrl);
		
	} else {
		if (part.hasPart != undefined) for (let innerPart of part.hasPart)  results = results.concat(parsePart(innerPart));
		if (part.hasInlinePart != undefined) for (let inlinePart of part.hasInlinePart)  results = results.concat(parsePart(inlinePart));
	}
	return results;
}

function parseBCRLExpression(expression: object) {
	let resultExpression : BCRLExpression = {};
	if (expression.hasComparator != undefined) resultExpression.operator = bcrlStringToOperator(expression.hasComparator);
	if (expression.hasOperator != undefined) resultExpression.operator = bcrlStringToOperator(expression.hasOperator);
	if (expression.hasUnit != undefined) resultExpression.unit = expression.hasUnit["$id"];
	if (expression.hasValue != undefined ) resultExpression.value=expression.hasValue;
	if (expression.hasBSDDValue != undefined) resultExpression.value=expression.hasBSDDValue["$id"];
	if (expression.hasTarget != undefined ) resultExpression.target = expression.hasTarget;
	if (expression.hasBSDDTarget != undefined) resultExpression.target = expression.hasBSDDTarget["$id"];
	if (expression.hasNestedValue != undefined && typeof expression.hasNestedValue === 'array') {
		resultExpression.value = [];
		for (const subExpression of expression.hasNestedValue) resultExpression.value.push(parseBCRLExpression(subExpression));
	} else if (expression.hasNestedValue != undefined && typeof expression.hasNestedValue === 'object') resultExpression.value = [parseBCRLExpression(expression.hasNestedValue)];

	if (expression.hasNestedTarget != undefined && typeof expression.hasNestedTarget === 'array') {
		resultExpression.target = [];
		for (const subExpression of expression.hasNestedTarget) resultExpression.target.push(parseBCRLExpression(subExpression));
	} else if (expression.hasNestedTarget != undefined && typeof expression.hasNestedTarget === 'object') resultExpression.target = [parseBCRLExpression(expression.hasNestedTarget)];
	
	return resultExpression;
}

function isRase(types:array) {
	if (types.includes("RequirementStatement")) return true;
	if (types.includes("ExceptionStatement")) return true;
	if (types.includes("ApplicationStatement")) return true;
	if (types.includes("SelectionStatement")) return true;
	return false
}