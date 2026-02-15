import {
  runBinaryEboolOperatorScenario,
  runBinaryEuintOperatorScenario,
  runScalarEuintUintOperatorScenario,
  runSelectEuintOperatorScenario,
  runUnaryEuintOperatorScenario,
} from "./operator-scenarios.ts";

type EuintOperatorType = Parameters<
  typeof runBinaryEuintOperatorScenario
>[0]["operatorType"];

type WithoutOperatorType<
  ScenarioParams extends {
    readonly operatorType: string;
  },
> = Omit<ScenarioParams, "operatorType">;

type BinaryEuintScenarioParams = Parameters<
  typeof runBinaryEuintOperatorScenario
>[0];

type ScalarEuintScenarioParams = Parameters<
  typeof runScalarEuintUintOperatorScenario
>[0];

type UnaryEuintScenarioParams = Parameters<
  typeof runUnaryEuintOperatorScenario
>[0];

type SelectEuintScenarioParams = Parameters<
  typeof runSelectEuintOperatorScenario
>[0];

type BinaryEboolScenarioParams = Parameters<
  typeof runBinaryEboolOperatorScenario
>[0];

type OperatorScenarioRunnerDependencies<
  OperatorType extends string,
  BinaryEuintParams extends {
    readonly operatorType: OperatorType;
  },
  ScalarEuintParams extends {
    readonly operatorType: OperatorType;
  },
  UnaryEuintParams extends {
    readonly operatorType: OperatorType;
  },
  SelectEuintParams extends {
    readonly operatorType: OperatorType;
  },
  BinaryEboolParams extends {
    readonly operatorType: OperatorType;
  },
> = {
  readonly runBinaryEuintOperatorScenario: (
    params: BinaryEuintParams,
  ) => Promise<void>;
  readonly runScalarEuintUintOperatorScenario: (
    params: ScalarEuintParams,
  ) => Promise<void>;
  readonly runUnaryEuintOperatorScenario: (
    params: UnaryEuintParams,
  ) => Promise<void>;
  readonly runSelectEuintOperatorScenario: (
    params: SelectEuintParams,
  ) => Promise<void>;
  readonly runBinaryEboolOperatorScenario: (
    params: BinaryEboolParams,
  ) => Promise<void>;
};

type TypedOperatorScenarioRunners<
  BinaryEuintParams extends {
    readonly operatorType: string;
  },
  ScalarEuintParams extends {
    readonly operatorType: string;
  },
  UnaryEuintParams extends {
    readonly operatorType: string;
  },
  SelectEuintParams extends {
    readonly operatorType: string;
  },
  BinaryEboolParams extends {
    readonly operatorType: string;
  },
> = {
  readonly runBinaryEuintOperatorScenario: (
    params: WithoutOperatorType<BinaryEuintParams>,
  ) => Promise<void>;
  readonly runScalarEuintUintOperatorScenario: (
    params: WithoutOperatorType<ScalarEuintParams>,
  ) => Promise<void>;
  readonly runUnaryEuintOperatorScenario: (
    params: WithoutOperatorType<UnaryEuintParams>,
  ) => Promise<void>;
  readonly runSelectEuintOperatorScenario: (
    params: WithoutOperatorType<SelectEuintParams>,
  ) => Promise<void>;
  readonly runBinaryEboolOperatorScenario: (
    params: WithoutOperatorType<BinaryEboolParams>,
  ) => Promise<void>;
};

const DEFAULT_OPERATOR_SCENARIO_RUNNER_DEPENDENCIES: OperatorScenarioRunnerDependencies<
  EuintOperatorType,
  BinaryEuintScenarioParams,
  ScalarEuintScenarioParams,
  UnaryEuintScenarioParams,
  SelectEuintScenarioParams,
  BinaryEboolScenarioParams
> = {
  runBinaryEuintOperatorScenario,
  runScalarEuintUintOperatorScenario,
  runUnaryEuintOperatorScenario,
  runSelectEuintOperatorScenario,
  runBinaryEboolOperatorScenario,
};

function bindScenarioRunnerToOperatorType<
  OperatorType extends string,
  ScenarioParams extends {
    readonly operatorType: OperatorType;
  },
>(
  runner: (params: ScenarioParams) => Promise<void>,
  operatorType: OperatorType,
): (params: WithoutOperatorType<ScenarioParams>) => Promise<void> {
  return async (params) => {
    const paramsWithOperatorType = {
      ...params,
      operatorType,
      // SAFETY: `WithoutOperatorType<ScenarioParams>` plus the bound
      // `operatorType` reconstructs `ScenarioParams` exactly.
    } as ScenarioParams;
    await runner(paramsWithOperatorType);
  };
}

export function createTypedOperatorScenarioRunnersFromDependencies<
  OperatorType extends string,
  BinaryEuintParams extends {
    readonly operatorType: OperatorType;
  },
  ScalarEuintParams extends {
    readonly operatorType: OperatorType;
  },
  UnaryEuintParams extends {
    readonly operatorType: OperatorType;
  },
  SelectEuintParams extends {
    readonly operatorType: OperatorType;
  },
  BinaryEboolParams extends {
    readonly operatorType: OperatorType;
  },
>(
  operatorType: OperatorType,
  dependencies: OperatorScenarioRunnerDependencies<
    OperatorType,
    BinaryEuintParams,
    ScalarEuintParams,
    UnaryEuintParams,
    SelectEuintParams,
    BinaryEboolParams
  >,
): TypedOperatorScenarioRunners<
  BinaryEuintParams,
  ScalarEuintParams,
  UnaryEuintParams,
  SelectEuintParams,
  BinaryEboolParams
> {
  return {
    runBinaryEuintOperatorScenario: bindScenarioRunnerToOperatorType(
      dependencies["runBinaryEuintOperatorScenario"],
      operatorType,
    ),
    runScalarEuintUintOperatorScenario: bindScenarioRunnerToOperatorType(
      dependencies["runScalarEuintUintOperatorScenario"],
      operatorType,
    ),
    runUnaryEuintOperatorScenario: bindScenarioRunnerToOperatorType(
      dependencies["runUnaryEuintOperatorScenario"],
      operatorType,
    ),
    runSelectEuintOperatorScenario: bindScenarioRunnerToOperatorType(
      dependencies["runSelectEuintOperatorScenario"],
      operatorType,
    ),
    runBinaryEboolOperatorScenario: bindScenarioRunnerToOperatorType(
      dependencies["runBinaryEboolOperatorScenario"],
      operatorType,
    ),
  };
}

export function createTypedOperatorScenarioRunnersForType(
  operatorType: EuintOperatorType,
): TypedOperatorScenarioRunners<
  BinaryEuintScenarioParams,
  ScalarEuintScenarioParams,
  UnaryEuintScenarioParams,
  SelectEuintScenarioParams,
  BinaryEboolScenarioParams
> {
  return createTypedOperatorScenarioRunnersFromDependencies(
    operatorType,
    DEFAULT_OPERATOR_SCENARIO_RUNNER_DEPENDENCIES,
  );
}
