const { jestConfig } = require('@salesforce/sfdx-lwc-jest/config');

module.exports = {
    ...jestConfig,
    // stand-ins for the base components the test tool has none of
    moduleNameMapper: {
        ...jestConfig.moduleNameMapper,
        '^lightning/(modal|modalHeader|modalBody|modalFooter|recordPicker)$': '<rootDir>/jest-mocks/lightning/$1/$1'
    },
    modulePathIgnorePatterns: ['<rootDir>/.localdevserver']
};
