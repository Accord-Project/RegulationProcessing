import {Operator} from "./Operator";

export type BCRLExpression = {
	operator: Operator
	unit: string
	target: string | Array<BCRLExpression>
	value: string | Array<BCRLExpression>
}