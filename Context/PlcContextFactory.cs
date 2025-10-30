using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace PlcWebTestt.Context
{
    public class PlcContextFactory : IDesignTimeDbContextFactory<PlcContext>
    {
        public PlcContext CreateDbContext(string[] args)
        {
            var optionsBuilder = new DbContextOptionsBuilder<PlcContext>();

            // Buraya appsettings.json'daki connection stringi doğrudan yazabilirsin:
            optionsBuilder.UseSqlServer("Data Source=HM0808K;Initial Catalog=Plc1;Integrated Security=True;Trust Server Certificate=True");

            return new PlcContext(optionsBuilder.Options);
        }
    }
}
