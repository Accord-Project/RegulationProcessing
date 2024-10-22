export enum Operator {
	 EQUALS,
	 NOTEQUALS,
	 EXISTS,
	 NOTEXISTS,
	 FORALL,
	 GREATERTHAN,
	 LESSTHAN,
	 GREATERTHANEQ,
	 LESSTHANEQ,
	 AND,
	 OR,
	 ADD,
	 SUBSTRACT,
	 DIVIDE,
	 MULTIPLICATION
};

export function operatorToString(input: Operator) : string {
	switch(input) {
    	case Operator.EQUALS:
       		return "==";	
	 	case Operator.NOTEQUALS:
	 		return "!=";
	 	case Operator.EXISTS:
	 		return "exists";	
		case Operator.NOTEXISTS:
			return "not exists";	
		case Operator.FORALL:
			return "forall";	
		case Operator.GREATERTHAN:
			return ">";	
		case Operator.LESSTHAN:
			return "<";	
		case Operator.GREATERTHANEQ:
			return ">=";	
		case Operator.LESSTHANEQ:
			return "<=";	
		case Operator.AND:
			return "&&";	
		case Operator.OR:
			return "||";	
		case Operator.ADD:
			return "+";	
		case Operator.SUBSTRACT:
			return "-";	
		case Operator.DIVIDE:
			return "/";	
		case Operator.MULTIPLICATION:
			return "*";
	}
	return "";
}

export function stringToOperator(input: string) : Operator {
	switch(input) {
        case "==": return Operator.EQUALS;
        case "!=": return Operator.NOTEQUALS;
        case "exists": return Operator.EXISTS;
        case "!exists": return Operator.NOTEXISTS;
        case "forall": return Operator.FORALL;
        case ">": return Operator.GREATERTHAN;
        case "<": return Operator.LESSTHAN;
        case ">=": return Operator.GREATERTHANEQ;
        case "<=": return Operator.LESSTHANEQ;
        case "&&": return Operator.AND;
        case "||": return Operator.OR;
        case "+": return Operator.ADD;
        case "-": return Operator.SUBSTRACT;
        case "/": return Operator.DIVIDE;
        case "*": return Operator.MULTIPLICATION;
      }
      return input;
}

export function bcrlStringToOperator(input: string) : Operator {
	switch(input) {
        case "CheckMethodComparator-eq": return Operator.EQUALS;
        case "CheckMethodComparator-neq": return Operator.NOTEQUALS;
        case "CheckMethodOperator-exists": return Operator.EXISTS;
        case "CheckMethodOperator-notExists": return Operator.NOTEXISTS;
        case "CheckMethodOperator-forall": return Operator.FORALL;
        case "CheckMethodComparator-gt": return Operator.GREATERTHAN;
        case "CheckMethodComparator-lt": return Operator.LESSTHAN;
        case "CheckMethodComparator-ge": return Operator.GREATERTHANEQ;
        case "CheckMethodComparator-le": return Operator.LESSTHANEQ;
        case "CheckMethodComparator-logicalAND": return Operator.AND;
        case "CheckMethodComparator-logicalOR": return Operator.OR;
        case "CheckMethodOperator-addition": return Operator.ADD;
        case "CheckMethodOperator-subtraction": return Operator.SUBSTRACT;
        case "CheckMethodOperator-division": return Operator.DIVIDE;
        case "CheckMethodOperator-multiplication": return Operator.MULTIPLICATION;
      }
      return input;
}