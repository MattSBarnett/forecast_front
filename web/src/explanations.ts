/** What each item in a GRIB2 message is for, by the name ecCodes gives it */
const EXPLANATIONS: Record<string, string> = {
  // Section 0: the start of the message
  identifier: 'The letters "GRIB", which mark the start of a message.',
  reserved: 'Not used. Kept free for future versions of GRIB.',
  discipline:
    'The broad subject of the data. It decides which tables the variable is looked up in, along with parameterCategory and parameterNumber.',
  editionNumber: 'The version of the GRIB format. GRIB2 files have 2 here.',
  totalLength: 'The size of the whole message in bytes. The next message in the file starts straight after.',

  // Section 1: who made it and when
  centre: 'The weather centre that produced the data.',
  subCentre: 'A part of that centre, numbered by the centre itself. 0 means none is given.',
  tablesVersion: 'Which release of the official code tables the message uses. New codes are added in each one.',
  localTablesVersion: "Which version of the centre's own extra tables is used, if any.",
  significanceOfReferenceTime:
    'What the date and time that follow stand for, such as when the forecast started or when something was observed.',
  year: 'The year of the reference time, in UTC. For a forecast this is normally when it started, not the time it is for.',
  month: 'The month of the reference time.',
  day: 'The day of the reference time.',
  hour: 'The hour of the reference time, in UTC.',
  minute: 'The minute of the reference time.',
  second: 'The second of the reference time.',
  productionStatusOfProcessedData: 'Whether this is a regular product, a test, research and so on.',
  typeOfProcessedData: 'Whether this is an analysis (the best estimate of the weather at the time), a forecast, or something else.',

  // Section 2: for the centre's own use
  grib2LocalSectionNumber:
    'How the centre has laid out the rest of this section. The spec leaves section 2 for each centre to use as it likes.',
  marsClass: "The class of data in MARS, ECMWF's archive.",
  marsType: 'The type of field in MARS, such as a forecast or an analysis.',
  marsStream: 'Which of the forecasting systems the data is from, as MARS names them.',
  experimentVersionNumber: 'The version or experiment that produced the data. ECMWF uses 0001 for its operational forecasts.',

  // Section 3: the grid
  sourceOfGridDefinition: 'Whether the grid is described here, or is one that was agreed in advance.',
  numberOfDataPoints: 'How many points the grid has.',
  numberOfOctectsForNumberOfPoints:
    'The size of each number in an optional list of row lengths, for grids whose rows have different lengths. 0 means there is no list.',
  interpretationOfNumberOfPoints: 'What the optional list of row lengths means, if there is one.',
  gridDefinitionTemplateNumber: 'The type of grid. It decides what the rest of this section holds.',
  shapeOfTheEarth: 'The shape and size of the Earth that the positions are based on.',
  scaleFactorOfRadiusOfSphericalEarth:
    "Where the decimal point goes in the Earth's radius below. Missing if shapeOfTheEarth already gives the size.",
  scaledValueOfRadiusOfSphericalEarth: "The Earth's radius, if it's a sphere of a size given here.",
  scaleFactorOfEarthMajorAxis: "Where the decimal point goes in the Earth's longer axis below.",
  scaledValueOfEarthMajorAxis: "The Earth's longer axis, if it's a slightly flattened sphere of a size given here.",
  scaleFactorOfEarthMinorAxis: "Where the decimal point goes in the Earth's shorter axis below.",
  scaledValueOfEarthMinorAxis: "The Earth's shorter axis, if it's a slightly flattened sphere of a size given here.",
  Ni: 'How many points there are along each row, from west to east.',
  Nj: 'How many rows there are, from north to south.',
  basicAngleOfTheInitialProductionDomain:
    'Lets the angles below use a different unit. 0 means they are in millionths of a degree.',
  subdivisionsOfBasicAngle: 'Goes with the basic angle above, and is missing when that is 0.',
  latitudeOfFirstGridPoint: 'The latitude of the first value, normally in millionths of a degree. North is positive.',
  longitudeOfFirstGridPoint: 'The longitude of the first value, normally in millionths of a degree, counted east from Greenwich.',
  latitudeOfLastGridPoint: 'The latitude of the last value, normally in millionths of a degree. South is negative.',
  longitudeOfLastGridPoint: 'The longitude of the last value, normally in millionths of a degree, counted east from Greenwich.',
  resolutionAndComponentFlags:
    'Yes or no settings: whether the spacing of the grid is given, and whether wind directions follow the compass or the grid.',
  iDirectionIncrement: 'The spacing between points along a row, normally in millionths of a degree.',
  jDirectionIncrement: 'The spacing between rows, normally in millionths of a degree.',
  scanningMode:
    'The order the values are stored in. The file has no position for each value, so this is needed to place them.',

  // Section 4: what the data is
  NV: 'How many extra numbers follow at the end of this section to describe the levels. Only used for some model levels.',
  productDefinitionTemplateNumber:
    'The kind of product, such as a value at one moment, an average over time or one of an ensemble. It decides what the rest of this section holds.',
  parameterCategory: 'The group the variable belongs to, within the discipline given at the start of the message.',
  parameterNumber:
    'The variable itself. The same number means different things in different groups, so it only makes sense with the discipline and category.',
  typeOfGeneratingProcess: 'How the data was made, such as by a forecast, an analysis or an ensemble.',
  backgroundProcess: "The centre's own number for the background process used. 255 means it isn't given.",
  generatingProcessIdentifier: "The centre's own number for the model that made the data.",
  hoursAfterDataCutoff: 'How many hours after the reference time observations were still accepted.',
  minutesAfterDataCutoff: 'The minutes to add to the hours above.',
  indicatorOfUnitForForecastTime: 'The unit of forecastTime below.',
  forecastTime: 'How far ahead of the reference time this is, in the unit above. The reference time plus this is the time shown on the map.',
  typeOfFirstFixedSurface: 'What kind of level the data is on, such as a pressure or a height, and its unit.',
  scaleFactorOfFirstFixedSurface: 'Where the decimal point goes in the level below: the value is divided by 10 to this power.',
  scaledValueOfFirstFixedSurface: 'The level itself, in the unit given by typeOfFirstFixedSurface. Pressures are in Pa, so 50000 is 500 hPa.',
  typeOfSecondFixedSurface: 'The other side of the layer, if the data covers a layer. Missing for a single level.',
  scaleFactorOfSecondFixedSurface: 'Where the decimal point goes in the second level below.',
  scaledValueOfSecondFixedSurface: 'The second level itself, if the data covers a layer.',

  // Section 4, for ensembles
  typeOfEnsembleForecast: 'Whether this member is the control or has had its starting point changed slightly.',
  perturbationNumber: 'Which member of the ensemble this is.',
  numberOfForecastsInEnsemble: 'How many members the ensemble has.',

  // Section 4, for values over a length of time
  yearOfEndOfOverallTimeInterval: 'The year when the period the data covers ends.',
  monthOfEndOfOverallTimeInterval: 'The month when the period the data covers ends.',
  dayOfEndOfOverallTimeInterval: 'The day when the period the data covers ends.',
  hourOfEndOfOverallTimeInterval: 'The hour when the period the data covers ends.',
  minuteOfEndOfOverallTimeInterval: 'The minute when the period the data covers ends.',
  secondOfEndOfOverallTimeInterval: 'The second when the period the data covers ends.',
  numberOfTimeRanges: 'How many steps of processing over time are described below.',
  numberOfMissingInStatisticalProcess: 'How many of the values that should have gone into the calculation were missing.',
  typeOfStatisticalProcessing: 'What was calculated over the period, such as a total, an average or a maximum.',
  typeOfTimeIncrement: 'How the times that went into the calculation follow on from each other.',
  indicatorOfUnitForTimeRange: 'The unit of lengthOfTimeRange below.',
  lengthOfTimeRange: 'How long the period is, in the unit above.',
  indicatorOfUnitForTimeIncrement: 'The unit of timeIncrement below.',
  timeIncrement: 'The gap between the times that went into the calculation. 0 means it was continuous.',

  // Section 5: how the values are packed
  numberOfValues: 'How many values are stored in section 7. Fewer than the points in the grid if some are missing.',
  dataRepresentationTemplateNumber: 'How the values are packed. It decides what the rest of this section holds.',
  referenceValue:
    'The starting value, R. Each value is (R + X × 2^E) ÷ 10^D, where X is the whole number stored for it, E is binaryScaleFactor and D is decimalScaleFactor.',
  binaryScaleFactor: 'E in the formula for the values. With D at 0, 2^E is the smallest difference the file can hold: -2 means steps of 0.25.',
  decimalScaleFactor: 'D in the formula for the values: they are divided by 10^D. 0 means no change.',
  bitsPerValue: 'How many bits each stored whole number has, before any compression. 9 bits can count from 0 to 511.',
  typeOfOriginalFieldValues: 'Whether the values were decimals or whole numbers before they were packed.',
  ccsdsFlags: 'Settings for the CCSDS compression, needed to undo it.',
  ccsdsBlockSize: 'How many values the CCSDS compression squeezes together at a time.',
  ccsdsRsi: 'How often, in blocks, the CCSDS compression stores a value in full instead of its difference from the one before.',
  typeOfCompressionUsed: 'Whether the JPEG 2000 compression kept every value exactly or lost some detail.',
  targetCompressionRatio: 'How much smaller the compression aimed to make the data. 255 means not given.',
  groupSplittingMethodUsed: 'How the values are split into groups, each packed with only as many bits as it needs.',
  missingValueManagementUsed: 'Whether missing values are marked among the values themselves.',
  primaryMissingValueSubstitute: 'The number that marks a missing value.',
  secondaryMissingValueSubstitute: 'A second number that marks a missing value, for a different reason.',
  numberOfGroupsOfDataValues: 'How many groups the values are split into.',
  referenceForGroupWidths: "The smallest number of bits per value in any group. Each group's own number is stored as an amount to add.",
  numberOfBitsUsedForTheGroupWidths: 'How many bits are used to store the amount for each group above.',
  referenceForGroupLengths: "The shortest group length. Each group's own length is stored as an amount to add.",
  lengthIncrementForTheGroupLengths: 'What the stored group lengths are multiplied by.',
  trueLengthOfLastGroup: 'The length of the last group, which may not fit the pattern of the others.',
  numberOfBitsForScaledGroupLengths: 'How many bits are used to store each group length.',
  orderOfSpatialDifferencing:
    'Whether differences between neighbouring values are stored (1), or differences between those differences (2).',
  numberOfOctetsExtraDescriptors: 'The size in bytes of the extra numbers needed to undo the differences.',

  // Sections 6 to 8: missing points, the values and the end
  bitMapIndicator: 'Whether section 6 has a map of which points have a value. 255 means every point has one.',
  codedValues:
    'The values themselves, packed as section 5 describes. The numbers in brackets are how many values there are and how many bytes they take up. The table of values shows them unpacked.',
  '7777': 'Four 7s, which mark the end of the message.',

  // In every section
  numberOfSection: 'Which section this is.',
}

export function explain(name: string): string | null {
  if (/^section\dLength$/.test(name)) return 'The size of this section in bytes, including these four.'
  return EXPLANATIONS[name] ?? null
}
