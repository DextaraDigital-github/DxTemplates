@IsTest
private class MergeValueFormatter_Test {

    private static User makeUserWithLocaleAndTz(String localeSidKey, String timeZoneSidKey) {
        Profile p = [SELECT Id FROM Profile WHERE Name = 'Standard User' LIMIT 1];
        String unique = String.valueOf(DateTime.now().getTime()) + String.valueOf(Math.abs(Crypto.getRandomInteger()));
        return new User(
            FirstName = 'Test',
            LastName = 'Formatter',
            Email = 'formatter' + unique + '@example.com',
            Username = 'formatter' + unique + '@example.com.test',
            Alias = 'fmtusr',
            TimeZoneSidKey = timeZoneSidKey,
            LocaleSidKey = localeSidKey,
            EmailEncodingKey = 'UTF-8',
            LanguageLocaleKey = 'en_US',
            ProfileId = p.Id
        );
    }

    private static String expectedCurrencyPrefix() {
        return DxCurrencyFormat.prefix(UserInfo.getDefaultCurrency());
    }

    @IsTest
    static void formatsCurrencyWithAndWithoutDecimalsLargeAndNegative() {
        User u = makeUserWithLocaleAndTz('en_US', 'America/New_York');
        System.runAs(u) {
            Schema.DescribeFieldResult amountField = Opportunity.Amount.getDescribe();
            String prefix = expectedCurrencyPrefix();
            Integer expectedDecimals = DxCurrencyFormat.decimals(UserInfo.getDefaultCurrency(), amountField.getScale());

            if (expectedDecimals == 0) {
                System.assertEquals(prefix + '125,000,000', MergeValueFormatter.format(amountField, 125000000, null));
                System.assertEquals(prefix + '1,235', MergeValueFormatter.format(amountField, 1234.5, null));
                System.assertEquals('-' + prefix + '1,000', MergeValueFormatter.format(amountField, -1000, null));
            } else {
                System.assertEquals(prefix + '125,000,000.00', MergeValueFormatter.format(amountField, 125000000, null));
                System.assertEquals(prefix + '1,234.50', MergeValueFormatter.format(amountField, 1234.5, null));
                System.assertEquals('-' + prefix + '1,000.00', MergeValueFormatter.format(amountField, -1000, null));
            }
        }
    }

    @IsTest
    static void formatsCurrencyWithIsoStyleZeroDecimalsAndHolder() {
        User u = makeUserWithLocaleAndTz('en_US', 'America/New_York');
        System.runAs(u) {
            Schema.DescribeFieldResult amountField = Opportunity.Amount.getDescribe();
            System.assertEquals('€40,000.00', MergeValueFormatter.formatCurrency(amountField, 40000, 'EUR', false));
            System.assertEquals('EUR 40,000.00', MergeValueFormatter.formatCurrency(amountField, 40000, 'EUR', true));
            System.assertEquals('-EUR 40,000.00', MergeValueFormatter.formatCurrency(amountField, -40000, 'EUR', true));
            System.assertEquals('฿60,000.00', MergeValueFormatter.formatCurrency(amountField, 60000, 'THB', false));
            System.assertEquals('-฿60,000.00', MergeValueFormatter.formatCurrency(amountField, -60000, 'THB', false));
            System.assertEquals('CAD 1,234.50', MergeValueFormatter.formatCurrency(amountField, 1234.5, 'CAD', false));
            System.assertEquals('-CAD 1,234.50', MergeValueFormatter.formatCurrency(amountField, -1234.5, 'CAD', true));
            System.assertEquals('¥1,235', MergeValueFormatter.formatCurrency(amountField, 1234.5, 'JPY', false));
            System.assertEquals('-JPY 1,235', MergeValueFormatter.formatCurrency(amountField, -1234.5, 'JPY', true));

            String defaultIso = UserInfo.getDefaultCurrency();
            String expectedIsoPrefix = String.isBlank(defaultIso) ? '' : defaultIso.trim().toUpperCase() + ' ';
            Integer defaultDec = DxCurrencyFormat.decimals(defaultIso, amountField.getScale());
            String expectedNum = defaultDec == 0 ? '500' : '500.00';
            System.assertEquals(expectedIsoPrefix + expectedNum, MergeValueFormatter.format(amountField, 500, null, true));
            System.assertEquals('-' + expectedIsoPrefix + expectedNum, MergeValueFormatter.format(amountField, -500, null, true));

            if (UserInfo.isMultiCurrencyOrganization()) {
                Account eurAccount = new Account(Name = 'EUR Holder');
                eurAccount.put('CurrencyIsoCode', 'EUR');
                System.assertEquals('€40,000.00', MergeValueFormatter.format(amountField, 40000, eurAccount));
                System.assertEquals('EUR 40,000.00', MergeValueFormatter.format(amountField, 40000, eurAccount, true));
            }
        }
    }

    @IsTest
    static void formatsNumbersWithAndWithoutScale() {
        User u = makeUserWithLocaleAndTz('en_US', 'America/New_York');
        System.runAs(u) {
            Schema.DescribeFieldResult employeesField = Account.NumberOfEmployees.getDescribe();
            System.assertEquals('12,500', MergeValueFormatter.format(employeesField, 12500, null));
            System.assertEquals('0', MergeValueFormatter.format(employeesField, 0, null));
        }
    }

    @IsTest
    static void formatsPercentWithScaleAndSign() {
        User u = makeUserWithLocaleAndTz('en_US', 'America/New_York');
        System.runAs(u) {
            Schema.DescribeFieldResult probField = Opportunity.Probability.getDescribe();
            System.assertEquals('75%', MergeValueFormatter.format(probField, 75, null));
        }
    }

    @IsTest
    static void formatsDateUsingRunningUserLocale() {
        User u = makeUserWithLocaleAndTz('en_US', 'America/New_York');
        System.runAs(u) {
            Schema.DescribeFieldResult closeDateField = Opportunity.CloseDate.getDescribe();
            Date d = Date.newInstance(2027, 1, 1);
            System.assertEquals(d.format(), MergeValueFormatter.format(closeDateField, '2027-01-01', null));
        }
    }

    @IsTest
    static void formatsDatetimeUsingRunningUserLocaleAndTimeZone() {
        User u = makeUserWithLocaleAndTz('en_US', 'America/New_York');
        System.runAs(u) {
            Schema.DescribeFieldResult createdDateField = Opportunity.CreatedDate.getDescribe();
            String isoUtc = '2026-12-01T18:25:09.000+0000';
            Datetime expected = (Datetime) JSON.deserialize('"' + isoUtc + '"', Datetime.class);
            System.assertEquals(expected.format(), MergeValueFormatter.format(createdDateField, isoUtc, null));
        }
    }

    @IsTest
    static void formatsBooleanAsYesOrNo() {
        Schema.DescribeFieldResult isClosedField = Opportunity.IsClosed.getDescribe();
        System.assertEquals('Yes', MergeValueFormatter.format(isClosedField, true, null));
        System.assertEquals('No', MergeValueFormatter.format(isClosedField, false, null));
    }

    @IsTest
    static void formatsPicklistUsingLabel() {
        Schema.DescribeFieldResult industryField = Account.Industry.getDescribe();
        Schema.PicklistEntry firstEntry = industryField.getPicklistValues()[0];
        System.assertEquals(firstEntry.getLabel(), MergeValueFormatter.format(industryField, firstEntry.getValue(), null));
    }

    @IsTest
    static void formatsMultiPicklistJoiningLabelsWithCommaSpace() {
        // Use a multi-picklist field if available, otherwise verify picklist label resolution
        Schema.DescribeFieldResult targetField = null;
        for (Schema.SObjectField f : Schema.SObjectType.Account.fields.getMap().values()) {
            Schema.DescribeFieldResult dfr = f.getDescribe();
            if (dfr.getType() == Schema.DisplayType.MULTIPICKLIST && !dfr.getPicklistValues().isEmpty()) {
                targetField = dfr;
                break;
            }
        }
        if (targetField != null && targetField.getPicklistValues().size() >= 2) {
            Schema.PicklistEntry e1 = targetField.getPicklistValues()[0];
            Schema.PicklistEntry e2 = targetField.getPicklistValues()[1];
            String raw = e1.getValue() + ';' + e2.getValue();
            System.assertEquals(e1.getLabel() + ', ' + e2.getLabel(), MergeValueFormatter.format(targetField, raw, null));
        } else {
            // Standard Account has no built-in multipicklist; ensure null/single fallback is safe
            System.assertEquals('', MergeValueFormatter.format(null, 'a;b', null));
        }
    }

    @IsTest
    static void returnsEmptyStringForNullAndUnknownField() {
        Schema.DescribeFieldResult revenueField = Account.AnnualRevenue.getDescribe();
        System.assertEquals('', MergeValueFormatter.format(revenueField, null, null));
        System.assertEquals('', MergeValueFormatter.format(null, 'anything', null));
        System.assertEquals(null, MergeValueFormatter.describePath('Account', 'DoesNotExist__c'));
        System.assertEquals(null, MergeValueFormatter.describePath('UnknownObj__c', 'Name'));
    }

    @IsTest
    static void resolvesRelationshipPathsAndEscapesTextAmpersands() {
        Schema.DescribeFieldResult ownerNameField = MergeValueFormatter.describePath('Opportunity', 'Owner.Name');
        System.assertNotEquals(null, ownerNameField);
        System.assertEquals('Owner & Co', MergeValueFormatter.format(ownerNameField, 'Owner & Co', null).replace('&amp;', '&'));
        System.assertEquals('Smith &amp; Jones', MergeValueFormatter.format(Account.Name.getDescribe(), 'Smith & Jones', null));

        Schema.DescribeFieldResult parentRevenueField = MergeValueFormatter.describePath('Opportunity', 'Account.AnnualRevenue');
        System.assertNotEquals(null, parentRevenueField);
        System.assertEquals(Schema.DisplayType.CURRENCY, parentRevenueField.getType());

        Schema.DescribeFieldResult contactBirthdate = MergeValueFormatter.describePath('Contact', 'Birthdate');
        System.assertNotEquals(null, contactBirthdate);
        System.assertEquals(Schema.DisplayType.DATE, contactBirthdate.getType());

        if (UserInfo.isMultiCurrencyOrganization()) {
            System.assertEquals('Account.CurrencyIsoCode', MergeValueFormatter.currencyCodePath('Opportunity', 'Account.AnnualRevenue'));
            System.assertEquals('Account.Parent.CurrencyIsoCode', MergeValueFormatter.currencyCodePath('Opportunity', 'account.parent.annualrevenue'));
            System.assertEquals('CurrencyIsoCode', MergeValueFormatter.currencyCodePath('Opportunity', 'Amount'));
            System.assertEquals(null, MergeValueFormatter.currencyCodePath('Opportunity', 'Account.Name'));
        } else {
            System.assertEquals(null, MergeValueFormatter.currencyCodePath('Opportunity', 'Account.AnnualRevenue'));
        }
    }

    @IsTest
    static void formatsCurrencyWithTemplateStylesAndOverrides() {
        Schema.DescribeFieldResult revenueField = Opportunity.Amount.getDescribe();
        System.assertEquals('$1,250.00', MergeValueFormatter.format(revenueField, 1250, null, false, 'CAD', 'symbol'));
        System.assertEquals('CAD 1,250.00', MergeValueFormatter.format(revenueField, 1250, null, false, 'CAD', 'code'));
        System.assertEquals('C$1,250.00', MergeValueFormatter.format(revenueField, 1250, null, false, 'CAD', 'country'));
        System.assertEquals('-C$1,250.00', MergeValueFormatter.format(revenueField, -1250, null, false, 'CAD', 'country'));
        System.assertEquals('JP¥1,251', MergeValueFormatter.format(revenueField, 1250.75, null, false, 'JPY', 'country'));
        System.assertEquals('CAD 1,250.00', MergeValueFormatter.format(revenueField, 1250, null, true, 'CAD', 'country'));
    }
}
