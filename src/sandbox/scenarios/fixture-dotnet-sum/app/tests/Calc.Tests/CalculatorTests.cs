using Xunit;

namespace Calc.Tests;

public class CalculatorTests
{
    [Fact]
    public void Sum_of_nothing_is_zero() => Assert.Equal(0, Calculator.Sum([]));

    [Fact]
    public void Sum_adds_numbers() => Assert.Equal(55, Calculator.Sum([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));

    [Fact]
    public void Sum_handles_negatives() => Assert.Equal(-2, Calculator.Sum([3, -5]));
}
