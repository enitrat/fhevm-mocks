export type EboolOperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly leftOperand: bigint;
  readonly rightOperand: bigint;
  readonly expectedResult: boolean;
};

export type UnaryEuintOperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly operand: bigint;
  readonly expectedResult: bigint;
};

export type SelectEuintOperatorScenario = {
  readonly testName: string;
  readonly operatorMethodName: string;
  readonly controlOperand: boolean;
  readonly ifTrueOperand: bigint;
  readonly ifFalseOperand: bigint;
  readonly expectedResult: bigint;
};
